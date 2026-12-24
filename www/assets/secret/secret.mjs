/* secret.mjs: one secret in a picture (issues 178 and 209), on /secret/ and on each page that has website/parts/secret.html in it.
 *
 * Such a page can set it up for one job (issue 303), in the attributes of the box around it:
 *   data-first="make"      it starts with the form, and not with opening a picture
 *   data-field="..."       the label of the box for the secret, with the plain template
 *   data-decided="..."     which choices this job has made already: template, days, art, kind. secret.css hides them, and the usual answer stands
 *
 * It sends nothing and stores nothing. What it holds is in two places in the memory of the tab, and nowhere else (issue 373):
 *   mine    what a sender makes: the text, the words and the picture. It goes with "Done", with "I have told them", with a new secret, when the page unloads,
 *           and when the sender was away from these steps for ten minutes. So Back can bring it back
 *   held    what somebody received. It goes when they leave the page, or go on to another secret. The opened text goes already when they go back a step
 * Each step is an entry in the history of the browser, with the name of the step in its state and nothing else: { step: 'send' }.
 * Text from a secret is only ever put on the page with textContent. The page's policy (tools/sitekit.py) refuses innerHTML altogether.
 */
import { seal, open, inspect, tidy, fromText, toText, randomWords, findSecret } from './api.mjs'
import { TEMPLATES } from './templates.mjs'
import { KINDS, readPicture, getSoon } from './kinds/index.mjs'
import { loadPicture } from './picture.mjs'
import { drawCard } from './card.mjs'
import { drawArt } from './drawn/engine.mjs'
import { drawMessage, cardAlt } from './message-card.mjs'
import { mountPicker } from './drawn/pick.mjs'
import { toPng } from './drawn/png.mjs'
import { whatIs, untilLine } from './carry.mjs'
import { dragOut } from './drag.mjs'
import { takeNote, leaveNote, FROM, AGAIN } from './pass-on.mjs'

const LIMIT = 240                                       // bytes of UTF-8. The size to which both kinds of code were measured
const WORD_COUNT = 6, DAY = 86400000
const PAGE = 'https://send.sgit.ai/secret/'         // the address on the card and in the message. Always the real one, also in a test
const AWAY = 10 * 60000                                 // so long Back brings back what a sender made, after they left these steps
const MAKER = ['make', 'send', 'say', 'done']           // the steps of a sender. The others are for who got something
const SCREENS = ['open', 'make', 'send', 'say', 'done', 'ask', 'read', 'ended', 'unknown', 'person', 'paste']
const $ = id => document.getElementById(id)
const box = document.querySelector('.sealed'), job = box.dataset
const doors = $('doors'), HOME = '/secret/', SHARE = '/secret/share/'       // the two doors are on /secret/ and /secret/share/, and not on a page for one job
const show = (el, on) => { el.hidden = !on }
const say = (id, text) => { $(id).textContent = text; if ($(id).classList.contains('msg')) show($(id), !!text) }

let mine = {}                                           // text, typed, suggested: the form. made: { file, block, words }, the picture and its words, or no words. kept: the line of the last step
let held = {}                                           // sealed, noun, opens, endsAt, text
let now = null                                          // the step that is on the screen
let left = 0, timer                                     // when the sender left the steps of a sender, and what clears them ten minutes later
let round = 0                                           // goes up when the page is cleared or shows another step, so a slow answer from before is dropped

// ---------- small helpers ----------
function randomBelow(n) {                               // rejection sampling: every value is equally likely
    const top = Math.floor(65536 / n) * n, two = new Uint16Array(1)
    do crypto.getRandomValues(two); while (two[0] >= top)
    return two[0] % n
}
const size = text => new TextEncoder().encode(text).length
function when(date) {
    const f = o => new Intl.DateTimeFormat('en-GB', o).format(date)
    const year = date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }
    return `${f({ weekday: 'long' })} ${f({ day: 'numeric', month: 'long', ...year })}, ${f({ hour: '2-digit', minute: '2-digit' })}`
}
/** The sealed bytes out of a link, or out of a block with our words around it. */
const find = input => fromText(findSecret(input))
/** The words the way we suggest them: small letters, one space between. For a phone that adds a capital, or typed commas. */
const plain = typed => tidy(typed.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' '))
/** The browser asks before it leaves, as long as the only copy of the words is here. */
const warn = e => { e.preventDefault(); e.returnValue = '' }
async function copy(text, status, done, field) {
    try { await navigator.clipboard.writeText(text); say(status, done) }
    catch { getSelection().selectAllChildren(field); if (field.select) { field.focus(); field.select() } say(status, matchMedia('(pointer: coarse)').matches ? 'Not copied. Hold the marked text, and choose Copy.' : `Not copied. Press ${/Mac/.test(navigator.platform) ? 'Cmd' : 'Ctrl'} + C now.`) }
}

// ---------- screens ----------
/** The address that a step has. */
const place = name => !doors ? location.pathname : MAKER.includes(name) ? SHARE : HOME
/** Shows a step, and nothing more. What is secret on it is written when it comes, and taken off the page when it goes. */
function display(name, { focus = true } = {}) {
    leaveStep(); now = name; round++
    for (const s of SCREENS) show($(s), s === name)
    box.dataset.step = name
    say('notice', ''); show($('unsure'), ['open', 'ask'].includes(name))
    if (doors) {                                             // both addresses have the same page, so a door opens here, also with no internet
        show(doors, ['open', 'make', 'paste'].includes(name))
        for (const a of doors.children) if (a.pathname === place(name)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current')
    }
    if (MAKER.includes(name)) { left = 0; clearTimeout(timer) } else away()
    enterStep()
    const title = $(name).querySelector('h1, h2')
    if (focus || !job.first) document.title = `${title.textContent}, send.sgit.ai`
    if (focus) { toTop(); title.focus({ preventScroll: true }) }
}
/** A step that somebody takes. It is an entry in the history, but not the first step, the same one again, or one that is there `instead` of the last. */
function go(name, options = {}) {
    const step = history.state?.step, to = [{ step: name }, '', place(name)]
    if (!step || step === name || options.instead) history.replaceState(...to); else history.pushState(...to)
    display(name, options)
}
/** Back or Forward in the browser. When what a step had is gone, the nearest one that is there. */
function shown(step, options) {
    delete held.text                                         // it needs the words again
    if (MAKER.includes(step)) {
        const has = { make: 'text' in mine, send: mine.made, say: mine.made?.words, done: mine.kept }[step]
        if (has) display(step, options); else if ('text' in mine) display('make', options); else start({ ...options, instead: true })
    } else if (['ask', 'read'].includes(step) && held.sealed) display('ask', options)
    else if (step === 'paste') { drawPaste(false); display('paste', options) }
    else { show($('open-who'), true); display('open', options) }
}
let then = null                                          // what a button of ours does after it went back
const back = f => { then = f; history.back() }
/** On a page for one job there is a title above us, so the top is ours and not the page's. */
const toTop = () => job.first ? box.scrollIntoView() : scrollTo(0, 0)
function enterStep() {
    if (now === 'make') { $('secret').value = mine.text ?? ''; $('words').value = mine.typed ?? ''; drawCount(); drawWords(); drawNow() }
    if (now === 'say') say('say-words', mine.made.words)
    if (now === 'done') say('done-kept', mine.kept)
    if (now === 'ask') drawAsk()
}
/** What was typed stays in memory and goes off the page. */
function leaveStep() {
    if (now === 'make') { mine.text = $('secret').value; mine.typed = $('words').value }
    for (const id of ['secret', 'words', 'block', 'phrase', 'pasted', 'file']) $(id).value = ''
    for (const id of ['say-words', 'read-text', 'read-label', 'steps', 'open-error', 'open-status', 'send-status', 'message-status', 'block-status', 'read-status']) $(id).replaceChildren()
    for (const id of ['secret-error', 'words-error', 'words-note', 'make-error', 'ask-error', 'paste-error']) say(id, '')
    for (const id of ['secret', 'words', 'phrase', 'pasted']) $(id).removeAttribute('aria-invalid')
    $('block-box').open = false
    busy($('make-button'), false); busy($('ask-button'), false)
}
/** Lets go of all that a sender made. */
function clearMine() {
    leaveStep(); mine = {}; round++; left = 0; clearTimeout(timer); removeEventListener('beforeunload', warn)
    $('message').value = ''; for (const id of ['done-kept', 'send-until']) $(id).replaceChildren()
    $('card').width = $('card').height = 0
}
/** Lets go of all that somebody received. */
function clearReceived() {
    held = {}; round++
    for (const id of ['read-text', 'read-label', 'steps', 'open-error', 'ask-open', 'ask-until', 'read-until', 'paste-damaged']) $(id).replaceChildren()
    for (const id of ['phrase', 'pasted', 'file']) $(id).value = ''
    for (const id of ['read-steps', 'paste-damaged']) show($(id), false)
    busy($('ask-button'), false)
}
const clear = () => { clearMine(); clearReceived() }
/** The sender is somewhere else, on this page or on another one, and the ten minutes run. A page that the browser keeps for Back does not run, so `tooLong` is asked before anything comes back. */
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

// ---------- the sender ----------
const template = () => TEMPLATES[Number(document.querySelector('input[name=template]:checked').value)]

TEMPLATES.forEach((t, i) => {
    const label = document.createElement('label'), input = document.createElement('input')
    Object.assign(input, { type: 'radio', name: 'template', value: String(i), checked: i === 0, autocomplete: 'off' })
    label.append(input, ` ${t.name}`)
    $('templates').append(label)
})
/** The first kind in the list is chosen, and the sender can take another one. */
const kindNow = () => KINDS.find(k => k.id === document.querySelector('input[name=kind]:checked').value)
KINDS.forEach((k, i) => {
    const label = document.createElement('label'), input = document.createElement('input')
    Object.assign(input, { type: 'radio', name: 'kind', value: k.id, checked: i === 0, autocomplete: 'off' })
    label.append(input, ` ${k.name}`)
    $('kinds').append(label)
})
const NAMES = { drawn: 'a drawing', strip: 'plain colour code', qr: 'QR code' }
/** Which drawing, and its colours. All of them came with the page, so they are here when somebody turns off the internet to check us. */
const artwork = mountPicker($('art-picker'), undefined, { swatches: true, addressIn: $('with-address') })
function drawKind() { const drawn = kindNow().shape === 'drawn'; show($('art-picker'), drawn); show($('with-address'), drawn); say('becomes', drawn ? 'Your secret becomes the marks in this drawing.' : 'Your secret becomes a code like this.'); drawNow() }
let drew = ''
/** The picture beside the form: what is chosen, with made-up bytes, about as many as the secret will have. So its marks get smaller when the text gets longer. */
function drawNow() {
    const canvas = $('preview'), kind = kindNow(), { drawing, mood } = artwork(), bytes = 56 + 8 * Math.ceil(Math.min(size($('secret').value), LIMIT) / 8), what = [kind.id, drawing, mood, bytes].join()
    say('choices-now', [template().name, document.querySelector('input[name=days]:checked').parentElement.textContent.trim(), ...kind.shape === 'drawn' ? [] : [NAMES[kind.id] ?? kind.name]].join(', '))
    if (job.decided?.includes('art') || what === drew) return
    drew = what
    const ctx = canvas.getContext('2d', { willReadFrequently: true }), { width, height } = canvas, pad = 60
    if (kind.shape === 'drawn') drawArt(canvas, { drawing, mood, bytes })
    else { ctx.fillStyle = '#F6F1E8'; ctx.fillRect(0, 0, width, height); kind.draw(ctx, Uint8Array.from({ length: bytes }, (_, i) => i * 73 + i * i * 17 + 43 & 255), { x: pad, y: pad, width: width - 2 * pad, height: height - 2 * pad }) }
    $('art').style.backgroundColor = `rgb(${[...ctx.getImageData(2, height >> 1, 1, 1).data].slice(0, 3)})`           // the ground goes on beside the drawing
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
    if (!on) { const b = document.createElement('strong'); b.textContent = 'Anyone who has the picture can read this.'; $('lock-off').append(b, ` ${WHOLE}`) }
}
function drawWords() {
    const own = tidy($('words').value), different = new Set(own.toLowerCase().split(' ')).size
    right('words', 'words-error')
    say('words-label', own === mine.suggested ? 'Suggested passphrase' : 'Your own passphrase')
    say('words-note', !own || own === mine.suggested ? ''
        : different >= 5 || (own.length >= 16 && new Set(own).size >= 10) ? 'Words that a person chooses are easier to guess than random ones.'
        : 'This is too easy to guess. Someone with the picture can let a program try millions. Use the suggested words.')
    say('words-help', mine.made?.words && own === mine.made.words ? 'The same words as for the picture that you just made. They open both.' : 'They need these words to open it. They do not open an earlier picture.')
}
function suggest() {
    mine.suggested = randomWords(WORD_COUNT).join(' ')
    $('words').value = mine.suggested; drawWords()
}
/** A new secret: an empty form and new words. */
function start(options) {
    clear()
    for (const input of document.querySelectorAll('input[name=template]')) input.checked = input.value === '0'
    for (const input of document.querySelectorAll('input[name=days]')) input.checked = input.value === '7'
    for (const input of document.querySelectorAll('input[name=kind]')) input.checked = input.value === KINDS[0].id
    $('more-choices').open = false; $('lock').checked = true
    now = null; mine = { text: '', suggested: randomWords(WORD_COUNT).join(' ') }; mine.typed = mine.suggested
    drawKind(); drawTemplate(); drawLock(); go('make', options)
}

async function make(event) {
    event.preventDefault()
    if ($('make-button').disabled) return
    const text = $('secret').value, locked = $('lock').checked, words = tidy($('words').value), over = size(text) - LIMIT
    if (!text.trim()) return wrong('secret', 'secret-error', 'Type a secret first, or use a made-up one.')
    if (over > 0) return wrong('secret', 'secret-error', `This is ${over} ${over === 1 ? 'byte' : 'bytes'} too long. Make it shorter until the count is ${LIMIT} or less, or share it in parts. Nothing was made.`)
    if (locked && !words) return wrong('words', 'words-error', 'Type a passphrase, or switch it off.')
    const turn = round, days = Number(document.querySelector('input[name=days]:checked').value)
    say('make-error', ''); busy($('make-button'), true, 'Making the picture')
    try {
        const sealed = await seal({ text, template: template().id, opens: locked ? 'passphrase' : 'open', passphrase: locked ? words : undefined, endsAt: new Date(Date.now() + days * DAY) })
        const made = turn === round && await drawPicture(sealed, locked)
        if (turn !== round) return                          // somebody went on or back meanwhile: the picture from before is still the one that is there
        mine.made = { file: made.file, block: toText(sealed), ...locked && { words } }
        if (locked) addEventListener('beforeunload', warn); else removeEventListener('beforeunload', warn)
        made.put(); go('send')
    } catch (e) { if (turn === round) say('make-error', e.code === 'ECHECK' ? 'Your browser changes pictures, so this one would not open. Nothing was made. Try another browser, or switch off its protection against fingerprinting for this page.' : e.code ? e.message : 'It did not work in this browser. Nothing was made.') }
    finally { if (turn === round) busy($('make-button'), false) }
}
/** The picture as a file, and put(), which writes the step that sends it. It is read back first, the way the recipient will, so that we never give a picture that does not open. */
async function drawPicture(sealed, locked) {
    const { endsAt } = inspect(sealed), kind = kindNow(), canvas = document.createElement('canvas')
    const until = untilLine(endsAt), { title } = template()
    const drawn = kind.shape === 'drawn' && { bytes: sealed, opens: locked ? 'passphrase' : 'open', title, until, artwork: artwork() }
    if (drawn) drawMessage(canvas, drawn); else await drawCard(canvas, { title, address: PAGE, until, locked, bytes: sealed, kind })
    const blob = await toPng(canvas)
    let same = false
    try { const p = await loadPicture(blob), back = await readPicture(p); p.close(); same = back.length === sealed.length && back.every((b, i) => b === sealed[i]) } catch { /* not the same */ }
    if (!same) throw { code: 'ECHECK' }

    const file = new File([blob], 'send-picture.png', { type: 'image/png' })
    return { file, put() {
        const card = $('card'); card.width = canvas.width; card.height = canvas.height; card.getContext('2d').drawImage(canvas, 0, 0)
        card.setAttribute('aria-label', drawn ? cardAlt(drawn) : `The picture to send: ${title}. ${until}. It says how to open it, and has a ${NAMES[kind.id] ?? kind.name} and no drawing.`)
        $('message').value = locked
            ? `I sent you a secret as a picture. Save the picture, then open it here: ${PAGE}\nIt asks for a passphrase. I will tell you that another way.`
            : `I sent you a secret as a picture. Save the picture, then open it here: ${PAGE}\nPlease do not pass the picture on.`
        say('send-until', `Our page opens this picture until ${when(endsAt)}, your time.`)
        show($('send-step'), locked); show($('next'), locked); show($('send-open'), !locked); show($('open-more'), !locked)
        drawWays(file)
    } }
}
/** On a phone: share. On a computer: copy. Saving is always there. The first one that works is the main button. */
function drawWays(file) {
    const share = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] })
    const can = navigator.clipboard?.write && window.ClipboardItem
    show($('share-picture'), share); show($('copy-picture'), !!can)
    $('copy-picture').classList.toggle('second', share)
    $('save-picture').classList.toggle('second', share || !!can)
}
const AFTER = () => mine.made?.words ? ' They also need the passphrase.' : ''
async function sharePicture() {
    const { file } = mine.made, text = $('message').value, both = { files: [file], text }
    try { await navigator.share(navigator.canShare(both) ? both : { files: [file] }); say('send-status', `Picture shared.${AFTER()}`) }
    catch (e) { say('send-status', e.name === 'AbortError' ? 'Nothing was shared.' : 'Your browser did not let us share. Save the picture, and send it from your chat.') }
}
async function copyPicture() {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': mine.made.file })]); say('send-status', `Picture copied. Paste it in the chat.${AFTER()}`) }
    catch { say('send-status', 'Not copied. Save the picture, and send it from your chat.') }
}
function savePicture() {
    const url = URL.createObjectURL(mine.made.file), a = document.createElement('a')
    a.href = url; a.download = mine.made.file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000)
    say('send-status', `Picture saved. Send it in any chat.${AFTER()}`)
}

// ---------- the recipient ----------
const UNKNOWN = {
    ESERVER: 'It has a limit on how often it opens, and this page cannot count. Nothing was opened.',
    ECONTENT: 'It holds something that this page cannot show.',
    ECARD: 'It holds an access key for sending files, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.',
}
/** What went wrong with a picture, and what to do next. */
const PROBLEMS = {
    ENONE: ['There is no secret in this picture that we can find.', 'Look for the picture that says "send.sgit.ai", and choose that one. Is this the right one? Then ask the sender to send it again, as a file if the chat can do that.'],
    ESMALL: ['This picture is very small, so we could not read it.', 'Open it large in your chat, save it, and choose it here. If that does not help, ask the sender to send it again, as a file if the chat can do that.'],
    EFOREIGN: ['This picture has a QR code, but it is not one of ours.', 'Look for the picture that says "send.sgit.ai", and choose that one.'],
    EDAMAGED: ['There may be a code in this picture, but we could not read it.', 'A part may be missing, or the picture may be too small. Open the picture large in your chat, save it, and choose it here. If that does not help, ask the sender to send it again, as a file if the chat can do that.'],
    EPUBLIC: ['This is the picture of a public key, and not of a secret.', 'With it you can lock something for its owner. Give it to the page that sends, or keep it in your contacts.'],
    EPRIVATE: ['This is the picture of a PRIVATE key, and not of a secret.', 'We did not keep it. A private key is only for its owner, so show it to nobody. Only the keys of our test agents are public on purpose.'],
    EACCESS: ['This is an access key for sending files, and not a secret to read.', 'Go to Settings on this site, and choose the picture there.'],
    ENEWER: ['This picture was made with a newer version of our page.', 'Load this page again, and choose the picture once more. If that does not help, ask the sender for a new one.'],
    ETWO: ['There are two different secrets in this picture.', 'Choose the one picture that was sent to you, not a screenshot with more in it. If you are not sure which one that is, ask the sender.'],
    EMORE: ['There may be more than one code in this picture.', 'Choose the one picture that was sent to you, not a screenshot with more in it. If you are not sure which one that is, ask the sender.'],
    ELOAD: ['A part of this page did not arrive, so we could not look for every kind of code in this picture.', 'Load the page again, and choose the picture once more.'],
    ESLOW: ['It took too long to look for a secret in this picture.', 'Take a screenshot of only the card that says "send.sgit.ai", and choose the screenshot.'],
    EBROKEN: ['This picture is not complete.', 'Save it from the chat again. If that does not help, ask the sender to send it again.'],
    EKIND: ['Our page cannot read this kind of picture.', 'Take a screenshot of it, and choose the screenshot. A PNG or a JPEG works.'],
    ENOTPICTURE: ['This file is not a picture.', 'Choose the picture that you got. It says "send.sgit.ai".'],
    ELARGE: ['This picture is too large for our page.', 'Take a screenshot of it, and choose the screenshot.'],
    EMANY: ['That was more than one picture.', 'We open one at a time. Choose the first one, and then come back for the next.'],
    EEMPTY: ['There was no picture in that.', 'Copy the picture itself, or save it and choose it here.'],
    EDENIED: ['Your browser did not let us paste.', 'Save the picture, and choose it here.'],
}
function problem(code) {
    clearReceived(); go('open')
    const [what, next] = PROBLEMS[code] ?? PROBLEMS.EBROKEN, a = document.createElement('p'), b = document.createElement('p')
    a.className = 'msg err'; a.textContent = `${what} Nothing was opened.`; b.textContent = next + ' '
    b.append(Object.assign(document.createElement('a'), { href: '/learn/problems/#picture', textContent: 'What you can do', target: '_blank', rel: 'noopener' }))
    $('open-error').replaceChildren(a, b); show($('open-who'), false)
}
const begin = options => job.first === 'make' || location.pathname === SHARE ? start(options) : openStart(options)
function openStart(options) { clearReceived(); show($('open-who'), true); go('open', options) }

/** A secret that is typed or not yet told would be lost. Then we say so, and do not open anything. */
const unfinished = () => MAKER.includes(now) && (!!mine.made?.words || !!$('secret').value)
function busySending() {
    if (!unfinished()) return false
    say('notice', 'You are still sharing a secret. Finish that first, or open the picture in a new tab.'); toTop()
    return true
}
/** Files that were dropped, pasted or chosen: one way in for all three. */
async function take(files) {
    if (busySending()) return
    if (!files.length) return problem('EEMPTY')
    if (files.length > 1) return problem('EMANY')
    openStart({ focus: false }); say('open-status', 'Reading the picture')
    const turn = round
    await new Promise(ok => setTimeout(ok, 30))                 // so that the line above is on the screen
    let bytes, code, picture
    try { picture = await loadPicture(files[0]); bytes = await readPicture(picture); code = { 'public-key': 'EPUBLIC', 'private-key': 'EPRIVATE' }[whatIs(bytes).kind] } catch (e) { code = e.code ?? 'EBROKEN' }
    if (picture && ['ENONE', 'EDAMAGED'].includes(code) && Math.max(picture.width, picture.height) < 500) code = 'ESMALL'
    picture?.close()
    if (turn !== round) return
    if (code) return problem(code)
    const { kind, sealed } = whatIs(bytes); if (kind !== 'access-key') return receive(bytes)
    if (!leaveNote(toText(sealed), kind)) return problem('EACCESS')              // this page can talk to nobody and keeps nothing, so Settings asks what to do with it
    say('open-status', 'This is an access key for sending files. It opens in Settings, because this page can talk to nobody. Going there'); location.href = '/settings/'
}
/** Text that was pasted or dropped outside a box: an old link or block of text, or nothing of ours. */
function takeText(text) {
    if (busySending()) return
    if (/(^|[\s#])s\.[\w-]{20}/.test(text)) receive(text); else problem('EEMPTY')
}
async function pasteButton() {
    let files = [], text = ''
    try {
        for (const item of await navigator.clipboard.read()) {
            const type = item.types.find(t => t.startsWith('image/'))
            if (type) files.push(await item.getType(type)); else if (item.types.includes('text/plain')) text += await (await item.getType('text/plain')).text()
        }
    } catch { return problem('EDENIED') }
    if (files.length || !text) take(files); else takeText(text)
}

function drawPaste(damaged, again) {
    say('paste-title', damaged ? 'This is not complete' : 'Open a secret')
    say('paste-damaged', !damaged ? '' : again ? 'This is still not the whole of it. Nothing was opened.' : 'A part of it was lost on the way. Nothing was opened.')
    say('paste-help', damaged ? 'You did nothing wrong. Go back to the message, and copy all of the locked text or the whole link. Then paste it here. If that does not help, ask the person who sent it to send it again.' : 'Paste the locked text that you got, or a link from before. It stays in your browser.')
}
function refuse(e, noun) {
    const again = !$('paste').hidden && !$('paste-damaged').hidden
    clearReceived()
    if (e.code === 'EENDED') { say('ended-on', when(e.endsAt)); return go('ended') }
    if (noun === 'picture' && e.code === 'EDAMAGED') return problem('EDAMAGED')
    if (e.code === 'EDAMAGED' || e.code === 'EMARK') { drawPaste(true, again); return go('paste') }
    say('unknown-why', UNKNOWN[e.code] ?? 'It was made with another version of Send. Nothing was opened.')
    go('unknown')
}
/** Reads the label and asks for what it needs. Nothing is opened here. input: the bytes from a picture, or a block of text, or an old link: nobody can make a new one (issue 299).
 *  noun: what it came from, when /open/ passed it on as text. */
function receive(input, noun = typeof input !== 'string' ? 'picture' : /#\s*s\./.test(input) ? 'link' : 'text') {
    let sealed, label
    try {
        sealed = typeof input !== 'string' ? input : find(input); label = inspect(sealed)
        if (label.ended) throw { code: 'EENDED', endsAt: label.endsAt }
    } catch (e) { return refuse(e, noun) }
    clearReceived()
    if (label.opens === 'person') {                          // it needs a key, and this page keeps none. Only an old link goes along, as a note and never in an address
        if (noun === 'link') held = { pass: toText(sealed) }
        say('person-next', { link: 'Nothing was opened here. The secret goes along, still locked, inside your browser.', picture: 'Nothing was opened here. Choose the picture once more there: this page did not keep it.', text: 'Nothing was opened here. Paste the text once more there: this page did not keep it.' }[noun])
        return go('person')
    }
    held = { sealed, noun, opens: label.opens, endsAt: label.endsAt }
    go('ask')
}
function drawAsk() {
    const { noun, opens, endsAt } = held, locked = opens === 'passphrase'
    say('ask-until', endsAt ? `Our page opens this ${noun} until ${when(endsAt)}, your time.` : '')
    show($('ask-words'), locked); say('ask-open', locked ? '' : `Anyone else who has this ${noun} can read it too.`)
    say('ask-button', locked ? 'Open' : 'Show the secret')
}
async function openIt(event) {
    event.preventDefault()
    if ($('ask-button').disabled) return
    const locked = held.opens === 'passphrase', turn = round
    if (locked && !tidy($('phrase').value)) return wrong('phrase', 'ask-error', 'Type the passphrase. The sender has it.')
    right('phrase', 'ask-error'); busy($('ask-button'), true, 'Opening')
    // Exactly as typed first, so that a passphrase the sender made up keeps its full strength. We never say which one worked.
    const { sealed, noun } = held, typed = $('phrase').value, tries = locked ? [...new Set([tidy(typed), plain(typed)])].filter(Boolean) : [undefined]
    let got, error
    for (const passphrase of tries) {
        error = undefined
        try { got = await open(sealed, { passphrase }) } catch (e) { error = e }
        if (turn !== round) return
        if (error?.code !== 'EOPEN') break
    }
    busy($('ask-button'), false)
    if (error?.code === 'EOPEN') {
        if (!locked) return say('ask-error', `It did not open. The ${noun} was changed on the way. Ask for a new one.`)
        say('ask-button', 'Try again')
        return wrong('phrase', 'ask-error', 'It did not open. Check each word, and the order, with the sender. If the sender made up their own passphrase, capitals and signs count too. If all of it is right, ask for a new picture.')
    }
    if (got?.template === 'access-key') error = { code: 'ECARD' }
    if (error) return refuse(error, noun)
    go('read'); held.text = got.text
    drawSecret(got, locked, noun)
}
function drawSecret({ template: id, endsAt }, locked, noun) {
    const t = TEMPLATES.find(x => x.id === id) ?? TEMPLATES[0]
    say('read-label', t.opened); reveal(true)
    $('steps').replaceChildren(...t.steps.map(parts => {
        const li = document.createElement('li')
        li.append(...parts.map(p => { if (typeof p === 'string') return p; const a = document.createElement('a'); Object.assign(a, { href: p.href, textContent: p.text, target: '_blank', rel: 'noopener noreferrer' }); return a }))
        return li
    }))
    show($('read-steps'), t.steps.length > 0)
    say('read-until', `Save it where you keep passwords. Our page opens this ${noun}${endsAt ? ` until ${when(endsAt)},` : ''} for anyone who ${locked ? 'also has the passphrase' : 'has it'}.`)
}
function reveal(on) { say('read-status', ''); say('read-text', on ? held.text : 'Hidden'); say('hide', on ? 'Hide' : 'Show') ; held.shown = on }

// ---------- what the buttons do ----------
$('make-form').addEventListener('submit', make)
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
$('secret').addEventListener('input', () => { drawCount(); drawNow() })
$('words').addEventListener('input', drawWords)
$('phrase').addEventListener('input', () => right('phrase', 'ask-error'))
$('lock').addEventListener('change', drawLock)
const on = (id, f) => $(id).addEventListener('click', f)
const newTab = e => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey
doors?.addEventListener('click', e => {
    const to = e.target.closest('a')?.pathname; if (!to || newTab(e)) return
    e.preventDefault()
    if (to === HOME) return openStart()
    if (mine.text === undefined || mine.made) start(); else if (now !== 'make') go('make')         // what was typed is still there, and a picture that was made is not mixed up with a new one
})
on('person-link', e => { if (!newTab(e) && held.pass && !leaveNote(held.pass, 'person')) { e.preventDefault(); held = {}; say('person-next', 'Your browser keeps no notes for us. Go there, and paste your link once more.') } })
on('made-up', () => { $('secret').value = `${randomWords(2).join('-')}-${10 + randomBelow(90)}`; drawCount(); drawNow() })
on('other-words', suggest)
on('have-one', () => { clearReceived(); drawPaste(false); go('paste') })
on('have-picture', () => openStart())
on('to-open', () => openStart())
on('choose', () => $('file').click())
$('file').addEventListener('change', () => { const files = [...$('file').files]; if (files.length) take(files) })
on('paste-button', pasteButton)
on('share-picture', sharePicture)
on('copy-picture', copyPicture)
on('save-picture', savePicture)
// The same as text, for somebody who cannot see a picture and for an agent. It is not on the page before it is asked for.
$('block-box').addEventListener('toggle', () => { $('block').value = $('block-box').open && mine.made?.block || ''; say('block-status', '') })
on('copy-block', () => copy($('block').value, 'block-status', 'Copied. Paste it in the chat.', $('block')))
dragOut($('card'), () => mine.made?.file)
on('copy-message', () => copy($('message').value, 'message-status', 'Message copied.', $('message')))
on('to-say', () => go('say'))
on('back-link', () => back())
on('lock-it', () => back(() => { delete mine.made; $('message').value = ''; $('card').width = $('card').height = 0; $('lock').checked = true; drawLock(); drawWords() }))
for (const [id, kept] of [
    ['told', 'This page kept nothing, and the words are gone from it. If you copied or saved the picture, it may still be on this device. Without the words it does not open.'],
    ['open-done', `This page kept nothing. ${WHOLE} On a shared computer, delete the file, copy some other text now, and sign out of your chat.`],
]) on(id, () => { clear(); mine.kept = kept; go('done', { instead: true }) })          // so Back does not go to words that are gone
on('again', () => start({ instead: true }))
on('to-make', () => start())
on('copy-secret', () => { if (!held.shown) reveal(true); copy(held.text, 'read-status', 'Copied. It stays on your clipboard until you copy something else.', $('read-text')) })
on('hide', () => reveal(!held.shown))

// ---------- arriving and leaving ----------
/** The home page and /send/ only look. They give us nothing but a note that they found one, so the person gives the picture once more, and we say so. */
const ONCE_MORE = 'That is one of our pictures. Please give it to this page once more: the page before this one did not keep it, and did not pass it on.'
/** Reads the part after #, and takes it out of the address bar before anything else happens. */
function arrive(options) {
    const hash = location.hash
    if (hash) history.replaceState(hash === '#main' && now ? { step: now } : null, '', location.pathname + location.search)
    if (hash === '#main') return options && begin(options)     // "Skip to the page", for somebody with a keyboard
    if (hash === '#share') { if (!busySending()) start() }                 // a link from before v0.1.33, and it goes on to /secret/share/
    else if (hash.length > 1) receive(hash); else if (options) begin(options)
}
say('limit', `Up to ${LIMIT} bytes, so that the picture stays easy to read. A plain letter takes 1. A letter like é, or an emoji, takes more.`)
history.replaceState(null, ''); history.scrollRestoration = 'manual'       // a reload starts clean
const note = takeNote([...FROM, AGAIN])                 // from another page of ours, and gone from the storage now, whatever happens next
if (window.top !== window.self) show($('framed'), true)
else {
    if (!note || location.hash.length > 1) arrive({ focus: false })
    else if (note.noun === AGAIN) { openStart({ focus: false }); say('notice', ONCE_MORE) }
    else receive(note.sealed, note.noun)
    show($('paste-button'), !!navigator.clipboard?.read)
    const files = data => [...data?.files ?? []], field = e => e.target.closest?.('textarea:not([readonly]), input[type=text]')
    /** A file may be dropped anywhere. Text in a box is left to the browser. */
    const ours = e => e.dataTransfer?.types.includes('Files') || !field(e)
    const lit = on => document.body.classList.toggle('dropping', on)
    addEventListener('dragover', e => { if (ours(e)) { e.preventDefault(); lit(true) } })
    addEventListener('dragleave', e => { if (!e.relatedTarget) lit(false) })
    addEventListener('drop', e => {
        lit(false)
        if (!ours(e)) return
        e.preventDefault()
        const got = files(e.dataTransfer), text = e.dataTransfer?.getData('text/plain')
        if (got.length || !text) take(got); else takeText(text)
    })
    addEventListener('paste', e => {
        const got = files(e.clipboardData), text = e.clipboardData?.getData('text/plain') ?? ''
        if (field(e) && (text || !got.length)) return
        e.preventDefault()
        if (got.length || !text) take(got); else takeText(text)
    })
    addEventListener('hashchange', () => arrive())      // a second link, opened in the same tab
    addEventListener('popstate', e => {
        if (location.hash) return                           // a second link: hashchange is next
        const f = then; then = null
        if (tooLong()) clearMine()
        shown(e.state?.step ?? (location.pathname === SHARE || job.first === 'make' ? 'make' : 'open')); f?.()
    })
    // persisted: the browser may keep this page as it is, for Back. Then what a sender made stays in memory, and off the page until they are back. All the rest goes now.
    addEventListener('pagehide', e => {
        if (!e.persisted) return clear()
        clearReceived(); leaveStep(); away()
    })
    addEventListener('pageshow', e => {
        if (!e.persisted) return
        const step = now, late = tooLong(); if (late) clearMine()
        now = null                                          // nothing is on the page, so nothing is taken from it
        if (!MAKER.includes(step)) return begin({ focus: false, instead: true })
        shown(step, { focus: false })
        if (late) say('notice', 'You were away for more than ten minutes. This page has cleared your secret and the words.')
    })
}
getSoon()
