/* send.js: the send box, on /send/. A file or a secret, who can open it (who.js), and for a file where it lives. It is
 * locked here (lock.js). Every byte of a file that leaves this page is ciphertext, and the name goes inside it. What is sent is seen before it goes (send-look.js), while it goes, with a bar
 * and Cancel (watch), and after it: then the person chooses how to hand over its key, as a picture or another way (hand-over.js, issue 418). A file needs an access key (Settings) to upload,
 * unless it goes to the person's own Google Drive (send-google.js). While the site has a free one, one small file goes with that (freeKey in api.js). A secret becomes a picture (paper.js), and the same as a block of text. It
 * does not come to us, and is never put in a link (issue 299). The chat that carries the picture keeps it, locked.
 * The form is website/parts/send.html. A page can set it up for one job (issue 303), in the attributes of the box around it, .job:
 *   data-what="secret"  data-who="person"  data-to="to.…"  data-text="..."     what is chosen, for whom, and what stands in the box
 *                                    data-who="open" stays the first choice when the way changes, where any other page takes a passphrase for a file in a picture
 *   data-way="picture"             the way that is chosen first for a file, on a page that says "no account" (#888)
 *   data-decided="what who to"     which of these choices this job has made: site.css hides them
 * One picture is looked at beside that, in this browser: it may hold a secret for this person, see picture.js. */
import { loadApi, settings, openUrl, canBeKey, keyWorks, freeKey, accountNow, onlyHere } from './api.js'
import { $, $$, h, bytesLabel, copyButton, button, row, status, failed, noAnswer, fileGone, helpLink, fileDrop, entriesIn, qrOf, askFirst, saveAs, forFriend } from './ui.js'
import { tooLarge, writeAll } from './size.js'
import { wire, orStop } from './wire.js'
import { isPicture, glance, ask, about, passOn } from './picture.js'
import { takeNote, noteCard } from '../for.js'
import { leaveNote, takeNote as passed } from '../secret/pass-on.mjs'
import { lockFile, lockSecret, lockedHow } from './lock.js'
import { whoCanOpen, whoLine } from './who.js'
import { testAgent } from './people.js'
import { makePicture, asImage, handOut, otherDrawings } from './paper.js'
import { ROOM, untilLine, untilWords, lastDay } from '../secret/carry.mjs'
import { googleWay } from './send-google.js'
import { myKeys } from './keystore.js'
import { count as tally } from '../obs/count.js'

const send = await loadApi()
const cfg = settings(send), job = document.querySelector('.job')?.dataset ?? {}
if (!job.what && job.who === 'person' && /\bwho\b/.test(job.decided ?? '')) $('#via-box').before($('#who-box'))          // a page for a file to one person (issue 303): the field for their key stays right after the file, also once it is chosen
const el = {
    zone: $('#drop'), input: $('#file'), picked: $('#picked'), form: $('#send-form'), go: $('#go'), prog: $('#progress'), picture: $('#picture'),
    result: $('#result'), token: $('#token-notice'), free: $('#free-note'), expires: $('#expires'), secret: $('#secret-text'), secretSays: $('#secret-says'), count: $('#secret-count'), many: $('#many-note'), vaultPick: $('#vault-pick'), vaultName: $('#vault-name-row'),
}
/** What the page after the sending needs beyond this page: see handCode() below. Other parts of this page need some of it too. */
const MAKING = 'app/after-steps.js app/as-agent.js app/file-look.js app/gallery.js app/hand-over.js app/preview.mjs app/says-picture.js app/send-look.js secret/api.mjs secret/card.mjs secret/drawn/access.mjs secret/drawn/address.mjs secret/drawn/alpine.mjs secret/drawn/balloon.mjs secret/drawn/blossom.mjs secret/drawn/coded.mjs secret/drawn/engine.mjs secret/drawn/helix.mjs secret/drawn/index.mjs secret/drawn/liftoff.mjs secret/drawn/lock.mjs secret/drawn/marks.mjs secret/drawn/monarch.mjs secret/drawn/png.mjs secret/drawn/saturn.mjs secret/drawn/softly.mjs secret/file-card.mjs secret/kinds/drawn.mjs secret/kinds/index.mjs secret/kinds/qr.mjs secret/kinds/strip.mjs secret/live.mjs secret/message-card.mjs secret/picture.mjs secret/says-inside.mjs secret/strip.mjs'.split(' ')          // hand-over.js and what it needs beyond this page: tools/check.py compares it with the import lines
/** Asks for one file, and says if it came. Not with import(): some browsers never ask again for a module that failed once on a page (Chromium 153), so none is imported before all of them came.
 *  prefetch puts it where import() finds it. Where a browser has none (Safari), preload asks under an address of its own each time, because a failed one is remembered too. */
const coming = new Map(), can = rel => !!document.createElement('link').relList?.supports?.(rel), AHEAD = can('prefetch') ? 'prefetch' : can('preload') ? 'preload' : null, LATE = 15000; let asks = 0
const bring = file => coming.get(file) ?? coming.set(file, new Promise(ok => {
    const l = h('link', { rel: AHEAD, as: 'script', crossorigin: '' }), end = came => { clearTimeout(late); if (!came) coming.delete(file); l.remove(); ok(came) }, late = setTimeout(end, LATE, false)
    l.onload = () => end(true); l.onerror = () => end(false); l.href = new URL(`../${file}`, import.meta.url).href + (AHEAD === 'preload' ? `?ask=${++asks}` : ''); document.head.append(l)
})).get(file)
/** Before anything else on this page imports some of those files: it waits until they came, and asks three times. One import() while the connection was gone, and such a browser makes no picture any more until the page is loaded
 *  again, though the file is saved (v0.2.83, a press just before the connection came back). With no files it waits only for the connection, and asks for nothing ahead. */
const loaded = new Set()          // what was imported after that: it is in the page, and needs no connection any more
async function allHere(module, ...files) {
    if (loaded.has(module)) return
    for (const wait of [0, 1000, 3000]) { if (wait) await new Promise(ok => setTimeout(ok, wait)); if (await came(files.length ? [module, ...files] : [])) return loaded.add(module) }
    throw new TypeError('Failed to fetch dynamically imported module')          // as the browser says it: each caller has its words for that
}
/** Once. Not while the browser says that there is no connection, also when a prefetch came: it can be asked for again. Who saves data gets no prefetch from the browser. */
const came = async files => navigator.onLine !== false && (!AHEAD || !!navigator.connection?.saveData || !(await Promise.all(files.map(bring))).includes(false)) && navigator.onLine !== false
const LOOK = ['app/file-look.js', 'app/gallery.js', 'app/send-look.js'], SECRETS = MAKING.filter(f => f.startsWith('secret/'))
const transfer = $('input[name=where][value=transfer]'), vault = $('input[name=where][value=vault]'), pictureWay = $('input[name=where][value=picture]')
const FIRST_WAY = job.way ?? 'google'          // or 'picture'
let files = []
{ const before = globalThis.sendHalf; globalThis.sendHalf = () => (document.querySelector('#sent-note') ? '' : files.length ? 'A file is chosen, and not sent yet.' : document.querySelector('#secret-text')?.value.trim() ? 'A secret is typed, and not sent yet.' : '') || before?.() || '' }          // the menu of the personas asks before it changes this tab (#665)
let viaChosen = false          // the person chose the way: then the page changes it no more
let wayBefore = null          // how files went before an example was tried: a real file goes that way again
const examples = new WeakSet()          // the files that are examples of ours, and not of the person: the page says so as long as one of them is chosen (issue 605)
const access = $('#access')           // an access key that came as a picture is asked about here
let bundle = null         // several files or a folder: { items: [{ path, file }], label }. What goes is one zip of them, and that is in `files` like any other file (issue 406)
let maker = null          // stops the zip that is being made
let busy = false
let begun = false          // did the server take something of this sending already?
let usedFree = false       // did this sending go with the free access key of the site?
const freeLine = el.free?.textContent, vaultWhy = $('#vault-why').textContent      // #free-note is there only when the site has a free key
/** The page that opens it: for the picture, the message and the screen. The strict page opens what needs no key. A person's key is kept by the
 *  other pages of this site, so that one opens there. Always the real address, also in a test, and never with anything after it. */
const PAGE = 'https://send.sgit.ai/open/'
const badgeLine = h('p', { class: 'badge-line', role: 'status' }); el.result.after(badgeLine)          // there and empty from the start, for a screen reader; the badges come only when something was done
const newBadges = ids => ids?.length ? import('./badge-shelf.js').then(m => m.quietLine(el.result, { line: badgeLine })(ids)) : badgeLine.replaceChildren()
const number = n => n.toLocaleString('en-GB')
const what = () => $('input[name=what]:checked').value
// ---------- one box (issue 385): it takes a file, a picture or a text, sees what it is, and shows only that journey ----------
const startText = $('#start-text'), openCard = $('#open-card'), pasteButton = $('#paste-button'), pasteSays = $('#paste-says'), startAgain = $('#start-again')
let shut = false          // the swap chose the person, and the line above the box says so: More choices stays closed
const TITLES = { start: 'Start here', file: 'Send a file', secret: 'Share a secret', open: 'Open what you got' }
let added = null          // words and files in one picture, for one person (Issues__Send #844): with-files.js, once files are added
let line = null          // a line along with a file that was chosen first, for one person: with-words.js, once it goes to one
function along() { const on = what() === 'file' && files.length > 0 && who.opens() === 'person' && !!who.now().person && el.result.classList.contains('hidden'); if (line) line.show?.(on); else if (on) line = allHere('app/with-words.js', LOOK[0]).then(() => import('./with-words.js')).then(m => { line = m.start($('#keep-them')); along() }, () => { line = null }) }
function withFiles() { try { return what() === 'secret' && who.opens() === 'person' } catch { return false } }          // who is made below, and may draw while it is made
function both() { return withFiles() && !!added && added.files().length > 0 }
let writing = null          // a contact chosen by the swap, or by a note from /open/: { name, print }. The title says "Write to …" while they are chosen (a visitor saw no sign of them)
const titleOf = to => writing && to !== 'open' ? `Write to ${writing.name}` : TITLES[to]          // text, never HTML: the name is the contact's own
/** What goes to a person whom one chose is a message, and not a secret (Dinis, Issues__Send #966). Nobody: the words of the page come back. */
function writeTo(them) {
    if (!them && !writing) return; writing = them
    $('label[for=start-text]').textContent = startText.placeholder = them ? 'or write a message' : 'or type a secret'; $('label[for=secret-text]').textContent = them ? 'Your message' : 'Your secret'
}
/** start: only the box. file, secret: that journey and nothing of the others. open: what was given is ours, and opens elsewhere. */
function toStage(to) {
    if (!el.form.dataset) return
    if (!job.what) { const row = $('#go-row'), after = [$('#live-messages-says'), $('#progress')]; if (to === 'secret') $('#a-secret').after(row, ...after); else { if (to === 'file') $('#more').before(row); else $('#more').after(row); (to === 'file' ? $('#more') : row).after(...after) } }          // what is sent and the main button near each other (issues 406 and 426); for a secret the picture comes below them (#1324)
    if (to === 'secret' && !job.what) wakeUp()
    el.form.dataset.stage = to; $('#stage-title').textContent = titleOf(to); startAgain.classList.toggle('hidden', to === 'start')
    document.dispatchEvent(new CustomEvent('send-stage', { detail: to }))
}
const stageNow = () => el.form.dataset.stage
let over = null                   // a file was sent, and is handed over now: hand-over.js
const whoBox = $('#who-box'), whoHome = whoBox.previousElementSibling
let signer = null, awake = false          // signs a secret for a contact with a key card: signed.js. awake: the picture's code is here
let whoChosen = false             // a secret goes with six words, and a file with its link, until the person chooses (issue 385)
const who = whoCanOpen({ send, onChange: () => { remember(); draw(); over?.feed(true) }, onEdit: () => { remember(); if (what() === 'secret') draw(); else along(); over?.feed() }, onText: t => giveBack(t), answers: true }), google = googleWay({ send, cfg, el, allHere: module => allHere(module, ...LOOK), again: backWith, redraw: () => { firstWay(); draw() } }), more = $('#more')

$('#endpoint-label').textContent = new URL(cfg.endpoint).host; $('#endpoint-why')?.classList.toggle('hidden', new URL(cfg.endpoint).host !== 'send.sgraph.ai')          // why another address (#212): only for the server that the site says it of, /learn/from-sgraph/

// vaults this browser holds, for the "into a vault" option
const vaults = cfg.ring.list({ kind: send.KEYRING_KINDS.VAULT_KEY })
el.vaultPick.replaceChildren(h('option', { value: 'new' }, 'a new vault'), ...vaults.map(v => h('option', { value: v.id }, v.label || v.vaultId || v.id)))
el.vaultPick.addEventListener('change', () => el.vaultName.classList.toggle('hidden', el.vaultPick.value !== 'new'))

fileDrop(el.zone, el.input, takeAny)
/** The two buttons are there from the start, paler, and work from now on. */
const ready = b => { b.classList.remove('waits'); b.removeAttribute('aria-disabled') }
const folder = $('#folder'), chooseFolder = $('#choose-folder'), several = $('#several')
if ('webkitdirectory' in folder && matchMedia('(hover: hover) and (pointer: fine)').matches) ready(chooseFolder); else chooseFolder.classList.add('hidden')          // a phone has no folders to choose, and site.css shows no link there from the start
chooseFolder.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); folder.click() })
folder.addEventListener('change', () => { const all = [...folder.files]; folder.value = ''; if (all.length) takeAny(all); else saySeveral('This folder is empty.') })
document.addEventListener('paste', e => {                 // a paste into a field that somebody types in is only a paste (issue 385)
    const got = [...(e.clipboardData ? e.clipboardData.files : [])], field = e.target.closest?.('input[type=text], textarea:not(#start-text)')
    if (field || !['start', 'file'].includes(stageNow()) || el.form.classList.contains('hidden')) return
    if (got.length) { e.preventDefault(); return takeAny(got, entriesIn(e.clipboardData)) }
    const text = e.clipboardData?.getData('text/plain') || ''
    if (stageNow() === 'start' && text.trim()) { e.preventDefault(); fromStart(text) }
})

/** One loose file stays as it is. Several, or a folder, become one zip in this browser. entries: what was dropped or pasted, see entriesIn. */
async function takeAny(picked, entries = []) {
    if (busy) return                                         // something is being sent: Cancel first
    const folders = entries.some(x => x?.isDirectory), inOne = picked.some(f => f.webkitRelativePath)
    if (picked.length === 1 && !folders && !inOne) {
        const [file] = picked, [entry] = entries          // a browser that cannot say what it is: a folder is a file that cannot be read
        if (entry === null && !file.type && await file.slice(0, 1).arrayBuffer().then(() => false, () => true)) { begun1(); return saySeveral('This browser cannot open a dropped folder. Choose the files instead.') }
        return take(picked)
    }
    begun1(); saySeveral('Looking at the files…'); const mine = ++latest, stop = maker = new AbortController()
    try {
        await allHere('app/several.js', LOOK[0]); const s = await import('./several.js'), all = folders ? await s.itemsOf(entries.filter(Boolean)) : s.itemsPicked(picked); if (mine !== latest) return
        const items = s.tidy(all), name = s.nameOf(all.length ? all : [{ path: `${entries.find(x => x?.isDirectory)?.name ?? ''}/x` }]), wrong = !items.length ? 'There are no files in this folder.' : s.why(items)
        if (wrong) return saySeveral(wrong)
        const bar = h('progress', { max: '1', value: '0', 'aria-label': 'Making one zip' }), text = h('span', {}, `Making one zip of ${s.label(items)}`)
        several.className = 'several'; several.replaceChildren(h('p', {}, text), h('p', { class: 'several-bar' }, bar, button('Stop', () => { stop.abort(); begin() }, 'secondary', { id: 'stop-zip' })))
        const zip = await s.makeZip(items, name, { signal: stop.signal, progress: (done, whole) => { bar.value = whole ? done / whole : 1 } }); if (mine !== latest) return
        maker = null; bundle = { items, label: s.label(items) }; list([zip]); chosen()
        several.className = 'several'; several.replaceChildren(h('details', {}, h('summary', {}, 'What is in it'), h('ul', { class: 'list' }, ...items.slice(0, 200).map(({ path, file }) => h('li', {}, h('span', { class: 'mono' }, path), ' ', h('span', { class: 'muted' }, bytesLabel(file.size)))), items.length > 200 && h('li', { class: 'muted' }, `And ${number(items.length - 200)} more.`))))
    } catch (e) { if (mine === latest && e.name !== 'AbortError') saySeveral(e.code === 'changed' ? `${e.path} has changed since you chose it. Choose the files once more.` : e.code === 'unread' ? `Your browser could not read ${e.path}. Nothing was sent. Leave it out, or choose the files once more.` : e.code === 'large' ? `${e.path} is too large. One file can have 100 MB at most.` : 'The files could not be read. Nothing was sent. Choose them once more.') }
    finally { if (maker === stop) maker = null }
}
/** The box is about files now, and what was there before is gone. */
function begun1() {
    latest++; looking = null; lookOver(); maker?.abort(); maker = null; bundle = null; access.classList.add('hidden'); access.replaceChildren(); el.picture.replaceChildren(); el.input.value = ''
    list([]); fileStage()
}
/** What was chosen, to look at: in the box, while it goes, and small after it. A folder shows its first pictures. When this does not load, its name and size are there all the same. */
const lookPlace = $('#file-look'); let looked = null
async function showLook() {
    const file = files[0], items = bundle?.items; if (looked?.file === file && file) return
    looked?.close?.(); lookPlace.replaceChildren(); const mine = looked = file ? { file } : null; if (!file) return
    const made = await (mine.wait = allHere('app/send-look.js', ...LOOK).then(() => import('./send-look.js')).then(m => m.lookBefore(file, items, f => { if (looked === mine) { if (f !== file) f.madeFrom = file; if (examples.has(mine.file)) examples.add(f); mine.file = f; list([f]) } })).catch(() => null)); if (!made) return          // f: the photo without its hidden data (#450)
    if (looked !== mine) return made.close()
    mine.close = made.close; mine.node = made.node; lookPlace.replaceChildren(made.node); if (brought) seen = false; inView()
}
const saySeveral = text => { several.className = 'several sg-note'; several.setAttribute('role', 'status'); several.replaceChildren(h('p', {}, text)) }
/** A Google Drive that is connected is the way that is chosen first, also where our server could take the file (Dinis Cruz, 30 Dec 2026, #936 point 4). */
function fileStage() { handCode(); if (stageNow() !== 'file') { const r = $('input[name=what][value=file]'); if (!r.checked) r.checked = true; toStage('file'); firstWay(); byDefault(); draw(); seen = false } }
/** The way that stands first, until the person chooses one: a picture for what fits in it, because it asks for no account; Google Drive for what is larger (Dinis Cruz, 1 January 2027). What is chosen can change, so this looks again with each file and each sign-in. */
const IN_PICTURE = 20971520
function firstWay() {
    if (viaChosen || busy || stageNow() !== 'file' || !files.length) return
    const can = FIRST_WAY === 'google' && google.canSend(), connected = can && google.signedIn(); if (!connected && (cfg.token || freeKey(cfg))) return
    const drive = can && !examples.has(files[0]) && (connected || files.reduce((n, f) => n + f.size, 0) > IN_PICTURE)          // an example asks for no account
    $(`input[name=where][value=${drive ? 'google' : 'picture'}]`).checked = true
}
/** On a short screen the box comes to the top, once, when the look of the file is there and its styles with it, so that the ways and the main button are seen together (issue 426). On the shortest phones with a wide font both do not fit by a few lines: then the upper edge of the box, up to 64 pixels, goes under the bar, and the button is whole. Never again after that: somebody may read. */
let seen = true, brought = false          // brought: the page brought it into view, and nobody has touched anything since. Then what the small picture moves, when it comes later, is made up for
for (const what of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(what, () => { brought = false }, { passive: true, capture: true })
function inView() { if (seen || el.form.dataset.looking) return; seen = brought = true; requestAnimationFrame(() => requestAnimationFrame(() => { const under = ($('#google-door').offsetHeight ? $('#google-shared') : el.go).getBoundingClientRect().bottom + 12 - innerHeight, room = el.form.getBoundingClientRect().top - (document.querySelector('.sg-header')?.offsetHeight ?? 0) - 12; if (under > 0 && room > 0) scrollBy({ top: Math.min(under, room + 64), behavior: 'instant' }) })) }

const OURS = 'This is one of our pictures, with a secret in it. Did somebody send it to you? Then give it once more to the page that opens it: this page does not pass it on.'
let latest = 0             // a slow look at an earlier picture says nothing once something else was chosen
let looking = null         // the look that goes on now. It gives true when it found one of ours, and asked
/** The file is there at once. A photo is looked at beside that, and nothing is said unless one of our own pictures was read. */
function take(picked) {
    const before = files; latest++; looking = null; lookOver(); access.classList.add('hidden'); access.replaceChildren()
    maker?.abort(); maker = null; bundle = null; several.className = 'several hidden'; several.replaceChildren()
    list(picked); if (picked.length) fileStage()
    const one = picked.length === 1 && isPicture(picked[0])
    if (!one) { if (picked.length) chosen(); return el.picture.replaceChildren() }
    const mine = latest, mineSays = h('p', { class: 'muted' }, 'Did somebody send you this picture? ', h('a', { href: '/open/' }, 'Open it'))
    // Nothing is offered to send before the page knows that it is not a picture that somebody sent to this person. On a slow line that took 12 seconds, and the form stood there as if nothing went on (#749)
    const plain = () => { if (el.picture.contains(wait)) el.picture.replaceChildren(mineSays); lookOver(); inView() }, wait = h('div', { id: 'looking-at' }, h('p', {}, 'Looking at the picture first: is it one that somebody sent you?'), h('progress', { 'aria-label': 'Looking at the picture' }))
    // another picture in the place of a file: what is not offered keeps its room, or the form falls together and grows again under the hand
    el.form.dataset.looking = before.length && document.querySelector('link[href*=send-file]')?.sheet ? 'again' : 'yes'; el.picture.replaceChildren(wait); lookTimer = setTimeout(() => wait.append(button('It is mine, I want to send it', () => { plain(); el.go.focus() }, 'secondary', { id: 'it-is-mine' })), 2500)
    looking = lookAt(picked[0], latest, before); looking.then(ours => { if (mine === latest) { plain(); if (!ours) chosen() } }, () => { if (mine === latest) { plain(); chosen() } })
}
/** A file of the person is there to be sent, and not one of our examples or a picture that somebody sent them: counted once for a page, before it is sent (#1108), and the same moment is a step on the bill (#82). */
const chosen = () => { if (!files.length || examples.has(files[0])) return; tell('send-a-file', 'choose'); import('./files-count.js').then(m => m.countChosen()).catch(() => {}) }
let lookTimer = 0
function lookOver() { clearTimeout(lookTimer); delete el.form.dataset.looking }
async function lookAt(file, mine, before) {
    await new Promise(ok => setTimeout(ok, 30))          // so that the name of the file is on the screen
    if (await import('./picture-file-look.js').then(m => m.inBox({ send, file, current: () => mine === latest, box: el.picture, place: openCard, open: () => { el.input.value = ''; list([]); toStage('open') }, hold: () => toStage('open'), back: () => toStage('file') }), () => 0)) return !(looking = null)
    if (mine !== latest) return false
    const found = await glance(file)
    if (mine !== latest) return false
    if (found) tally('secret.read')          // one of ours was read; a photo with nothing in it is only a file to send (#574)
    looking = null
    if (!found) {                                            // nothing in it. A file picture that a chat made a photo of is no file to send either: whoever got it is told what to ask for
        const way = await allHere('app/picture-file-look.js', 'secret/picture.mjs').then(() => import('./picture-file-look.js')).catch(() => null); const gone = await way?.lost(file, true); if (!gone || mine !== latest) return false
        toStage('open'); ask(el.picture, gone, [['Send it as a file anyway', () => { ask(el.picture, '', []); toStage('file') }]]); return true
    }
    if (found.kind === 'letter') { el.input.value = ''; list([]); el.picture.replaceChildren(); toStage('open'); openCard.replaceChildren(); openCard.classList.remove('hidden'); allHere('app/letter-read.js', ...LOOK).then(() => import('./letter-read.js')).then(m => m.letterGiven({ send, bytes: found.letter, place: openCard })).catch(e => failed(el.prog, e)); return true }          // a letter (#574)
    if (found.kind === 'card' || found.kind === 'answer') { el.input.value = ''; list([]); el.picture.replaceChildren(); swapOpen(m => m[found.kind === 'card' ? 'cardGiven' : 'answerGiven']({ send, bytes: found.card, place: openCard, sendTo })); return true }
    if (found.kind === 'access-key') {                       // it is not sent. What was chosen before it stays, so that the person goes on at once
        el.input.value = ''; list(before); el.picture.replaceChildren()
        const ways = () => row(button(files.length ? 'Go on with your file' : 'Choose a file', () => { access.classList.add('hidden'); if (files.length) el.go.focus(); else el.input.click() }, ''))
        import('./access-take.js').then(({ takeAccess }) => takeAccess({ send, box: access, sealed: found.sealed, current: () => mine === latest, kept: keyAgain, ways })).catch(e => { if (mine === latest) failed(el.prog, e) })
        return true
    }
    if (found.kind === 'file') {                             // the key of a file that somebody sent. It opens on /open/, which can fetch the file
        toStage('open'); if ($('#got')) { ask(el.picture, 'This picture opens a file that somebody sent. Going there', []); if (await passOn(found.sealed, file, 'file')) return true }
        ask(el.picture, 'This is one of our pictures. It opens a file that somebody sent you.', [['Open it', async () => { if (!await passOn(found.sealed, file, 'file')) location.href = '/open/' }], ['Send it as a file', () => { ask(el.picture, '', []); toStage('file') }]]); return true
    }
    const close = () => ask(el.picture, '', []), [text, go] = about(found, OURS)
    if (found.forOne && await isMine(send.secret.toText(found.bytes)) && mine === latest) { toStage('open'); ask(el.picture, FOR_YOU, []); if (await passOn(found.bytes, file)) return true }
    if (found.kind === 'public-key') ask(el.picture, 'This is the picture of a public key. With it you can encrypt something for its owner.', [['Encrypt something for them', () => forThem(found.key)], ['Send my key back', () => { close(); el.input.value = ''; list([]); swapOpen(m => m.answerOld({ send, text: found.key, place: openCard })) }], ['Send it as a file', close]])
    else if (found.kind === 'secret' && $('#got') && await (async () => { toStage('open'); ask(el.picture, 'This is one of our pictures, with a secret in it. It opens on its own page. Going there', []); return passOn(found.bytes, file) })()) return true          // on the home page nobody has to press anything more: there the picture and the secret are at once (issue 406)
    else if (found.kind === 'secret') { toStage('open'); ask(el.picture, 'This is one of our pictures, with a secret in it. It opens on its own page, which keeps nothing.', [['Open it', () => handOver(send.secret.toText(found.bytes), 'picture', found.forOne, go)], ['Send it as a file', () => { close(); toStage('file') }]]) }
    else { el.input.value = ''; list([]); ask(el.picture, text, [go, ['Choose another file', () => el.input.click()]]) }      // a private key is not sent as a file
    return true
}

function list(picked) {
    files = picked; document.dispatchEvent(new CustomEvent('send-box', { detail: files[0] ?? null }))          // what is in the box now: take.js
    el.picked.replaceChildren(...files.map(f => h('li', {}, h('span', { class: 'mono' }, f.name), ' ', h('span', { class: 'muted' }, bundle ? bundle.label : bytesLabel(f.size)))))
    el.picked.classList.toggle('hidden', !files.length); $('#example-note').classList.toggle('hidden', !examples.has(files[0])); if (wayBefore && files.length && !examples.has(files[0])) { if (!viaChosen) { wayBefore.checked = true; byDefault(); draw() } wayBefore = null } showLook()
    firstWay(); draw()               // a browser sends no change event for a choice the code makes
    if (files.length) anyFreeLeft()
}

/** Asked once, with the first file, so that nobody fills in the form for nothing. It counts no use, and tells the server nothing about the file. Without an answer nothing is said: "Lock and send" finds out. */
let asked = false
async function anyFreeLeft() {
    const free = freeKey(cfg)
    if (!free || asked || google.radio.checked || pictureWay.checked) return
    asked = true
    if (await keyWorks(new send.SendTransfers({ endpoint: cfg.endpoint, accessToken: free.key })).catch(() => true)) return
    el.free.className = 'sg-warn'; el.free.replaceChildren(...noneLeft()); draw()
}
/** The free files are used up. That is not a wrong key, so it has words of its own. What was chosen stays. */
const noneLeft = (what = '') => [`No free files are left for now. ${what}Try again later. A secret needs no key, and with your own access key you can still send this file. `,
    h('span', { class: 'row-actions' }, button('Send a secret', () => { status(el.prog, ''); toSecret() }), h('a', { class: 'btn secondary', href: '/settings/' }, 'Use your own access key'), h('a', { href: '/use/pricing/#get-a-key' }, 'How to get one'))]

/** A free file has the life that the data of the site says. What the person had chosen comes back with their own key. */
let before = null
function freeLife(free) {
    if (!!free === (before !== null)) return
    for (const o of el.expires.options) o.disabled = !!free && (o.value === '0' || Number(o.value) > free.days)
    // The same options are listed above the file picker on two use cases (#753).
    for (const item of $$('.u-size [data-expires]')) item.hidden = el.expires.querySelector(`option[value="${item.dataset.expires}"]`).disabled
    if (free) { before = el.expires.value; if (el.expires.selectedOptions[0].disabled) el.expires.value = String(free.days) } else { el.expires.value = before; before = null }
}

/** "Sign in with Google", in sight under the large button, while the picture stands first: what it brings, and no word of what is missing. Who else can see the files is said there too, before the press: it is the one sentence of
 *  #google-what, which comes up here with the button and goes back with it. */
let doorButton = null
function door(on) {
    const shared = $('#google-shared'), home = $('#google-what'), there = shared.parentElement !== home; if (on && !there) $('#google-door').after(shared); else if (!on && there) home.prepend(shared)
    $('#google-door').classList.toggle('hidden', !on); if (!on || doorButton) return
    const press = () => { viaChosen = true; google.radio.checked = true; byDefault(); draw(); google.signIn().then(() => el.go.focus(), () => {}) }
    doorButton = import('./google-button.js').then(m => $('#google-door').prepend(m.googleButton('Sign in with Google', press, { id: 'google-next', 'aria-describedby': 'google-brings google-shared' }))).catch(() => { doorButton = null })          // no connection: it is asked for again with the next change
}

/** Everything that depends on another choice, in one place. Called after every change. */
function draw() {
    signFor()          // who can open it may be another person now: signed.js
    const fits = added?.show(withFiles(), !cfg.token, !!signer) ?? true; $('#with-files')?.classList.toggle('hidden', !withFiles() && !(what() === 'secret' && added?.files().length)); $('#live')?.classList.toggle('with-files-on', both()); along()          // #844
    const secret = what() === 'secret', pic = !secret && pictureWay.checked, free = freeKey(cfg), apart = bundle && vault.checked ? bundle.items.map(i => i.file) : files, large = pic ? files.find(f => f.size > IN_PICTURE) : google.radio.checked ? files.find(f => f.size > google.MOST) : tooLarge(send, apart, !free ? undefined : free.megabytes * 1024 * 1024), open = who.opens() === 'open'
    freeLife(free)
    for (const [id, on] of [['#via-google', google.canSend()], ['#via-transfer', cfg.token || free], ['#have-key', !cfg.token], ['#a-file', !secret], ['#file-look', !secret], ['#where-box', !secret], ['#a-secret', secret], ['#secret-options', secret], ['#vault-why', !open || free]]) $(id).classList.toggle('hidden', !on)
    // A vault opens for whoever has its link, and needs an access key of the person's own. It takes several files one by one, where that is chosen under "More choices"; every other way takes one zip of them (issue 406).
    if (vault.checked && (!open || free)) transfer.checked = true
    vault.disabled = !open || !!free
    $('#vault-why').textContent = free ? 'A vault needs an access key of your own.' : vaultWhy
    google.show({ on: google.radio.checked && !secret, one: true, size: files[0]?.size ?? 0 })
    const drive = google.radio.checked
    // Tried on the real server: a vault takes no larger file than a link does. So a larger one is stopped here, and nobody waits for nothing.
    const over = !!large, inVault = bundle && vault.checked, tell = over || inVault, wrong = over, zip = bundle && !inVault
    el.many.textContent = !tell ? '' : over ? `${inVault ? large.name : zip ? 'The zip of them' : 'This file'} is ${bytesLabel(large.size)}. ${pic ? document.documentElement.dataset.inside && large.size <= google.MOST ? 'That is too large for a picture. Open Send in your browser, and choose the file again there: it can go to your own Google Drive.' : 'A picture takes up to 20 MB, your own Google Drive 100 MB.' : drive ? `Your own Google Drive takes up to ${bytesLabel(google.MOST)} for now.` : free ? `A free file has to be under ${free.megabytes} MB.` : zip ? 'A link takes less than 4 MB. Your own Google Drive takes 100 MB, and a vault takes them one by one: that is under "More choices".' : 'A file has to be under 4 MB, also in a vault.'}` : 'The files go into the vault one by one.'
    if (over) el.many.append(' ', helpLink('too-large'))
    el.many.className = `${wrong ? 'error' : 'muted'}${tell ? '' : ' hidden'}`
    el.go.textContent = both() ? 'Make the picture' : secret ? canCopy ? 'Copy the picture' : 'Save the picture' : pic ? 'Make the picture' : 'Encrypt and send'
    $('#live-share').classList.toggle('hidden', !secret || !canShare); $('#go-row').dataset.share = secret && canShare && !both() ? 'yes' : 'no'; if (!secret || both()) el.go.classList.remove('secondary'); else if (canShare) el.go.classList.add('secondary')          // one large button: Share, where the device can (#1324)
    $('#live-save').classList.toggle('hidden', !secret || !canCopy); if (secret) feed(true)
    messagesWay().catch(() => {})          // no button is the answer to anything that fails here
    if (writing && who.now().person?.print !== writing.print) { writeTo(null); if (!el.form.dataset.sending && stageNow() !== 'open') $('#stage-title').textContent = TITLES[stageNow()] }          // another person, or another way: the title goes with them
    const person = who.opens() === 'person'; if (!person) shut = false; else if (!shut) more.open = true      // somebody's key is chosen: it stays in sight, unless the swap chose them and says so above
    $('#send-form').dataset.empty = !secret && !files.length && (!person || shut) ? 'yes' : 'no'; $('#send-form').dataset.what = secret ? 'secret' : 'file'      // first only the box: the rest comes with the file (issue 385)
    const noKey = secret || drive || pic || free ? '' : !cfg.token ? 'To send a file via the Send server, you need an access key.' : canBeKey(cfg.token) ? '' : 'Your access key has a letter or a sign that cannot be right. Paste the whole key again.'
    el.go.disabled = busy || !!maker || !!noKey || (!secret && (!files.length || wrong)) || (both() && !fits)
    if (!secret && drive && !google.signedIn()) el.go.textContent = 'Sign in with Google and send'      // one press for both: the person said so with it (issue 385)
    $('#google-what').classList.toggle('hidden', secret || !drive)
    door(pic && !both() && FIRST_WAY === 'google' && google.canSend() && !google.signedIn() && files.length > 0 && !examples.has(files[0]))
    el.token.classList.toggle('hidden', secret || drive || pic || !!free || !!cfg.token)
    el.free?.classList.toggle('hidden', drive || pic || !free)
    if (secret && stageNow() === 'start') toStage('secret')      // something chose a secret already, an agent's key for example
    const words = secret && who.opens() === 'passphrase' && $('#phrase').value, wl = $('#words-line')      // the six words stand with the secret, before the button (issue 385)
    wl.classList.toggle('hidden', !words); if (words) wl.replaceChildren('The words that open it: ', h('b', { translate: 'no' }, words), '. Say them on a call, not in the same chat.')
    $('#via-box').classList.toggle('hidden', secret || files.length !== 1)
    for (const v of $$('input[name=via]')) v.checked = v.value === (drive ? 'google' : pic ? 'picture' : transfer.checked ? 'transfer' : '')
    $('#transfer-options').classList.toggle('hidden', !transfer.checked)
    $('#vault-options').classList.toggle('hidden', !vault.checked)
    $('#drop-hint').textContent = drive ? 'A file, several files or a folder: up to 100 MB.' : free ? `A file, several files or a folder: under ${free.megabytes} MB.` : 'A file, several files or a folder.'
    const everybody = who.opens() === 'person' && testAgent(who.now().person?.print)          // a test agent: its private key is public, so everybody can read it (Issues__Send #950)
    const days = Number($(secret ? '#secret-days' : '#expires').value), ends = days ? `for ${days} day${days > 1 ? 's' : ''}` : 'with no end date'
    $('#goes').textContent = pic ? open ? 'Anyone who has this picture can open the file, for ever. It cannot be ended or taken back. Send it only where the right person alone will see it.' : 'It is encrypted here, in this browser. Then you send the picture yourself.' : secret ? open ? 'Anyone who gets this picture, or a backup of it, can read it. So can the chat or e-mail service, unless it is end-to-end encrypted. Send it only to the right person.' : everybody ? `${everybody} is a test agent, and its key is public: everybody can read it, the chat or e-mail service that carries it too. Made-up content only. Our page opens it ${ends}.` : `We get nothing and keep nothing. The chat or e-mail service that carries the picture keeps it encrypted, and cannot read it. Our page opens it ${ends}.` : drive ? `${google.signedIn() ? '' : 'Google opens in a small window. '}Your own Google Drive keeps the encrypted file until you remove it, and Google cannot read it.` : vault.checked ? 'It goes into a vault. That has no end date, and our pages cannot delete one yet.' : `It works ${ends}. SG/Send keeps the encrypted file until ${days ? 'it ends' : 'you stop it'}, and cannot read it.`
    const plain = secret && open && !both(); $('#goes').classList.toggle('hidden', secret && !plain); $('#goes-until').classList.toggle('hidden', !plain)          // who can read it, once and before it goes; and when our page stops (#1324)
    if (plain) $('#goes-until').textContent = days ? `Our page opens it until ${untilWords(new Date(Date.now() + days * 864e5), t => t.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }))}. Other tools can read it after that too.` : 'It has no end date.'
    if (pic && open && files.length && !busy && !/\bwho\b/.test(job.decided ?? '')) {
        const pair = $('input[name=who][value=pair]')
        const person = $('input[name=who][value=person]')          // beside "for ever", and not only under More choices (#1324)
        if (person && !person.disabled) $('#goes').append(' ', button('Only for one person?', () => { more.open = true; whoChosen = true; person.click(); person.focus() }, 'as-words', { id: 'choose-person' }))
        if (!pair.disabled) $('#goes').append(' ', button('Two pictures, for two different chats', () => {
            more.open = true
            whoChosen = true
            pair.click()
            pair.focus()
        }, 'secondary', { id: 'choose-pair' }))
    }
    if (noKey) $('#goes').replaceChildren(noKey, ' ', h('a', { href: '/settings/' }, 'Put it in Settings'))
}
$$('input[name=who]').forEach(r => r.addEventListener('change', e => { if (e.isTrusted || e.detail) whoChosen = true }))          // detail: photo-in.js
const byDefault = () => { const pair = $('input[name=who][value=pair]'), noPair = what() === 'secret'; pair.closest('label').classList.toggle('hidden', noPair); if (noPair && pair.checked) who.start('open'); if (!job.who && !whoChosen && who.opens() !== 'person') who.start('open') }          // one picture with its key first (Dinis, 28 Dec; Issues__Send #522 e). A secret has no two pictures here: a choice of them left over becomes the open picture, with its sentence on the screen
$$('input[name=what], input[name=where], #expires, #secret-days').forEach(r => r.addEventListener('change', e => { if (r.name === 'where' && e.isTrusted) viaChosen = true; if (r.name === 'what' || r.name === 'where') byDefault(); draw() }))
const LINK = /^https:\/\/send\.sgit\.ai\/[\w\/.-]*#\S+$/, LOCKED = /^s\.[\w-]{40,}$/
/** What is encrypted goes on to the page that opens it as a note in this tab, read once and for a minute: never the words or a key (issue 385). */
function handOver(sealed, noun, forOne, fallback) {
    if (leaveNote(sealed, forOne ? 'person' : noun)) location.href = forOne ? '/open/' : '/secret/'
    else fallback?.[1]()          // this browser keeps no notes: give it once more there
}
/** Encrypted for a key of this browser: it is no file to send on, so it opens with no second press (Dinis, Issues__Send #966). */
const FOR_YOU = 'This message is for you. It opens on its own page. Going there', isMine = sealed => import('./open-other.js').then(m => m.keyHere(send.secret.inspect(send.secret.fromText(sealed)).to)).catch(() => false)
/** A text in the box: a link or an encrypted text of ours opens; anything else is a secret to share. Nothing is opened before a press, but for a message to a key of this browser. */
function fromStart(text) {
    clearTimeout(soon); const t = text.trim(); if (!t) return
    if (LINK.test(t) || LOCKED.test(t)) {
        startText.value = ''; toStage('open')
        openCard.replaceChildren(h('p', {}, LINK.test(t) ? 'This is a link of Send. It opens on its own page.' : 'This is an encrypted text of Send. It opens on its own page, which keeps nothing.'),
            row(button('Open it', () => { if (LINK.test(t)) location.href = t; else { let one = false; try { one = send.secret.inspect(send.secret.fromText(t)).opens === 'person' } catch { /* the page there says what is wrong */ } handOver(t, 'text', one, [null, () => { location.href = '/secret/' }]) } }, '', { id: 'open-it' })))
        if (LOCKED.test(t)) isMine(t).then(yes => { const press = $('#open-it'); if (yes && press) { press.closest('p,div').before(h('p', {}, FOR_YOU)); press.click() } })
        return openCard.classList.remove('hidden')
    }
    startText.value = ''; const r = $('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change'))
    el.secret.value = text; count(); draw(); toStage('secret'); el.secret.focus(); el.secret.setSelectionRange(text.length, text.length)
    tell('pass-a-password', 'type')          // pasted here, it came to the message with no input event there: the job has begun all the same (#1108)
}
// A keyboard that puts letters together (Japanese, Chinese, many phones) loses its place when the text moves to another field, and the first letter is then there twice. So a press
// on the field goes to the real one before anything is typed, and a text that is still being put together moves only when it is ready, or when nothing more comes for a while.
let soon = 0
const whenReady = () => { clearTimeout(soon); soon = setTimeout(() => fromStart(startText.value), 1500) }
startText.addEventListener('click', () => { if (stageNow() === 'start' && !startText.value) toSecret() })
startText.addEventListener('input', e => { if (e.isComposing) whenReady(); else fromStart(startText.value) })
startText.addEventListener('compositionend', () => fromStart(startText.value))
el.secret.addEventListener('paste', e => {                // a link or an encrypted text of ours opens, also when it is pasted here
    const text = (e.clipboardData?.getData('text/plain') || '').trim(); if (job.what || el.secret.value || !(LINK.test(text) || LOCKED.test(text))) return
    e.preventDefault(); begin(); fromStart(text)
})
if (navigator.clipboard?.read) ready(pasteButton); else pasteButton.classList.add('hidden')        // a phone has no Ctrl and V
pasteButton.addEventListener('click', async e => {
    e.preventDefault(); e.stopPropagation(); status(pasteSays, '')
    try {
        const got = [], items = await navigator.clipboard.read(); let text = ''
        for (const it of items) { const type = it.types.find(x => x.startsWith('image/')); if (type) got.push(new File([await it.getType(type)], 'pasted.' + type.split('/')[1], { type })); else if (it.types.includes('text/plain')) text += await (await it.getType('text/plain')).text() }
        if (got.length) takeAny(got); else if (text.trim()) fromStart(text); else status(pasteSays, 'There is nothing to paste yet. Copy a file, a picture or a text first.')
    } catch { status(pasteSays, 'This browser did not let the page read what you copied. In the box below, press Ctrl and V, or Command and V on a Mac. On a phone, hold your finger there and choose Paste.', 'error'); startText.focus() }
})
// ---------- a text is never lost, and never goes from one person to everybody without a question (Issues__Send #844) ----------
let kept = ''               // the text that was typed before Start again, on this page only
let meant = null            // the person that this text was for: { name, print }, until the person says otherwise
let anybody = false         // they said yes: whoever has the picture may open it
const keptLine = $('#kept-text'), forWhom = $('#for-whom')
function keep(t) { kept = t; keptLine.classList.toggle('hidden', !t) }
/** A text comes back to the message: after Start again, or from the box for a key. Added to what is there, never in its place. */
function giveBack(t) {
    if (!t.trim()) return
    if (files.length && what() === 'file') return keep(kept ? kept + '\n' + t : t)          // a file is chosen: the text waits beside it, and is not sent with it unasked
    const r = $('input[name=what][value=secret]'); if (!r.checked) { r.checked = true; r.dispatchEvent(new Event('change')) }
    el.secret.value = el.secret.value.trim() ? el.secret.value.replace(/\s*$/, '\n') + t : t; count(); draw(); toStage('secret'); el.secret.focus()
}
$('#add-file')?.addEventListener('click', () => $('#add-file-input').click())
$('#add-file-input')?.addEventListener('change', async e => { const got = [...e.target.files]; e.target.value = ''; try { added ??= (await allHere('app/with-files.js', LOOK[0]).then(() => import('./with-files.js'))).start($('#with-files'), () => { count(); draw() }); added.add(got) } catch (x) { failed(el.prog, x) } })          // the code comes with the first file (#844)
$('#kept-back').addEventListener('click', () => { const t = kept; keep(''); giveBack(t) })
/** Whom the text is for now: the person, when one is chosen. Changing the person changes it; going to everybody asks first. */
function remember() {
    const to = who.opens() === 'person' && who.how()?.to
    if (to?.fingerprint) { meant = { name: to.label || to.fingerprint, print: to.fingerprint }; anybody = false; forWhom.classList.add('hidden') }
}
const somethingToSend = () => !!el.secret.value.trim() || files.length > 0 || !!kept
/** The question, with the person's name. Gives true when nothing needs asking. */
function askFirstForWhom() {
    if (!meant || anybody || who.opens() === 'person' || !somethingToSend()) return true
    const name = meant.name, back = () => { forWhom.classList.add('hidden'); who.start('person'); draw() }
    forWhom.replaceChildren(h('p', {}, h('strong', {}, `This was for ${name} only.`), ` With this choice, whoever gets the picture can open it, and not only ${name}.`),
        row(button(`Keep it for ${name}`, back, '', { id: 'keep-for' }), button('Whoever has the picture', () => { anybody = true; meant = null; forWhom.classList.add('hidden'); draw() }, 'secondary', { id: 'for-anybody' })))
    forWhom.classList.remove('hidden'); more.open = true; forWhom.focus()
    return false
}
$$('input[name=who]').forEach(r => r.addEventListener('change', () => { if (r.checked && r.value !== 'person') askFirstForWhom() }))

/** Start again: everything goes, and only the box is there. A text that was typed and not sent waits beside the box (Issues__Send #844). */
function begin() {
    if (el.secret.value.trim() && el.result.classList.contains('hidden')) keep(kept ? kept + '\n' + el.secret.value : el.secret.value)
    counted = false; writeTo(null); added?.clear?.(); line?.clear?.(); whoBack(); maker?.abort(); maker = null; bundle = null; latest++; several.className = 'several hidden'; several.replaceChildren(); live?.clear(); if (waking) liveBox.classList.remove('hidden')
    newBadges(); bundle = null; list([]); el.input.value = ''; viaChosen = false; el.picture.replaceChildren(); openCard.replaceChildren(); openCard.classList.add('hidden'); status(pasteSays, '')
    el.secret.value = ''; startText.value = ''; count(); access.classList.add('hidden'); access.replaceChildren(); el.result.classList.add('hidden'); el.result.replaceChildren(); el.form.classList.remove('hidden'); status(el.prog, '')
    const r = $(`input[name=what][value=${job.what || 'file'}]`); r.checked = true; r.dispatchEvent(new Event('change')); toStage(job.what === 'secret' ? 'secret' : 'start'); fill(); draw()      // a page for one job starts where it started
}
startAgain.addEventListener('click', () => { begin(); $('#drop').focus() })
/** Swap keys with somebody (issue 410): swap.js, in the place of the box. sendTo: the box chooses the person whose answer came, for the next message. */
const swapOpen = f => { toStage('open'); openCard.replaceChildren(); openCard.classList.remove('hidden'); allHere('app/swap.js', ...LOOK).then(() => import('./swap.js')).then(f).catch(e => failed(el.prog, e)) }
const sendTo = async (text, how = 'choose') => { begin(); startText.focus(); shut = true; more.open = false; const to = await who[how](text); if (to?.known && to.label) { writeTo({ name: to.label, print: to.fingerprint }); $('#stage-title').textContent = titleOf(stageNow()) } return to }
/** Their answer, dropped on the panel of the swap or chosen there: read in this browser as the box reads a picture, and only a key card or an answer goes on. Gives false for anything else. */
async function swapGiven(file) {
    const found = isPicture(file) ? await glance(file) : null; if (found?.kind === 'letter') { tally('secret.read'); return { letter: found.letter } } if (found?.kind !== 'card' && found?.kind !== 'answer') return false
    tally('secret.read'); swapOpen(m => m[found.kind === 'card' ? 'cardGiven' : 'answerGiven']({ send, bytes: found.card, place: openCard, sendTo })); return true
}
/** A contact that /open/ chose after a swap, or "Send to them" on /contacts/: the line above the box says for whom, as on this page, until another person or another way is chosen.
 *  What has to be seen before anything is typed (a test agent, a name that looks like another one) stays in sight, in More choices. */
function forContact(to) {
    if (!to?.known) return forOwner(to); const line = $('#to-notice')
    if (testAgent(to.fingerprint) || $('#their-key-says .sg-warn, #their-key-says .sg-danger')) { shut = false; more.open = true }
    line.classList.add('one-to'); line.dataset.letter = [...to.label.trim()][0]?.toUpperCase() ?? '?'
    line.replaceChildren(h('strong', {}, to.compared || testAgent(to.fingerprint) ? `For ${to.label}.` : `For ${to.label} (not compared).`), testAgent(to.fingerprint) ? ' Type a secret or choose a file. Everybody can read it: made-up content only.' : ' Write a message or choose a file. Only they can open it.', ' ', button('Change', () => { line.classList.add('hidden'); shut = false; more.open = true; $('#to-change').click() }, 'secondary', { id: 'for-change' }))          // the name is the contact's own: h() makes text of it
    line.classList.remove('hidden')
    const still = () => { if ($('#contact').value === to.fingerprint && $('input[name=who][value=person]').checked) return; line.classList.add('hidden'); el.form.removeEventListener('change', soon) }, soon = () => setTimeout(still, 50); el.form.addEventListener('change', soon)          // also when another contact is chosen: never a wrong name over the box
}
/** "Encrypt something for them", with the picture of a public key: the box is empty and ready for words or a file, and a line above it says for whom, until another way to open it is chosen (#543). */
const forThem = async key => forOwner(await sendTo(key))
/** Also for a key that /open/ was given, and that is no contact (#1324). */
function forOwner(to) {
    const agent = to && testAgent(to.fingerprint), line = $('#to-notice'); if (!to) return
    line.classList.remove('one-to')
    line.replaceChildren(h('strong', {}, agent ? `For ${agent}, a test agent.` : 'For the owner of this key.'), agent ? ' Type a secret or choose a file. Everybody can read it: made-up content only.' : ' Type a secret or choose a file. Only they can open it.'); line.classList.remove('hidden')
    const still = () => { if (!$('input[name=who][value=person]').checked) { line.classList.add('hidden'); el.form.removeEventListener('change', still) } }; el.form.addEventListener('change', still)
}

/** "No file at hand?" (issue 605): a made-up file goes in as a chosen one does. What was given in the meantime comes first. The question if somebody sent this picture is not asked: it is ours. */
async function tryExample(id) {
    if (busy) return
    const mine = ++latest; status(pasteSays, 'Getting the example…')
    try {
        const file = await allHere('app/try-example.js', ...SECRETS).then(() => import('./try-example.js')).then(m => m.example(id)); if (mine !== latest || stageNow() !== 'start') return status(pasteSays, '')
        examples.add(file); takeAny([file]); if (!viaChosen && google.radio.checked) { wayBefore ??= google.radio; $('input[name=where][value=picture]').checked = true; byDefault(); draw() }          // an example asks for no account
        el.picture.replaceChildren(); $('#example-note').focus({ preventScroll: true }); status(pasteSays, '')          // the button that was pressed is gone, so a keyboard and a screen reader go on here
    } catch { if (mine === latest) status(pasteSays, 'The example did not come. Load the page again.', 'error') }
}
for (const b of $$('#examples button')) { const id = b.dataset.try; b.addEventListener('click', () => tryExample(id)); if (window.sendEarly?.claim?.(b.dataset.early)) tryExample(id) }

$('#swap-keys').addEventListener('click', () => swapOpen(m => m.showCard({ send, box: openCard, given: swapGiven })))
if (window.sendEarly?.claim?.('swap')) swapOpen(m => m.showCard({ send, box: openCard, given: swapGiven }))          // pressed before this code was here: not lost (#573)
/** A contact with a key card gets a secret signed by this browser's key that signs: signed.js. */
let signedFor = '', finding = null, whyNot = null          // finding: the signer is looked up, and no picture is made until it is known, so that none goes out unsigned by mistake
const UNSIGNED = 'The part of this page that signs did not load. So this goes out without your signature. To sign it, load the page again.'
const lookUp = (print, press) => import('./signed.js').then(m => m.signerFor(send, print, () => !!who.now().person?.along, press)).catch(() => ({ say: UNSIGNED, again: true }))          // again: our code did not come, so the next press asks for it once more
/** For the picture that is made after the press, with none ready before: the key of the person can still be read at the press, and the signer is looked up after that. Without this it went out unsigned, and nobody was told. */
async function knowSigner(to, press) { signFor(); while (finding) await finding; if (signedFor !== to || press && !signer || whyNot?.again) { const s = await lookUp(to, press); whyNot = s?.say ? s : null; signer = s?.say ? null : s } }
function signFor(press = false) { const print = who.now().person?.print ?? ''; if (!awake || print === signedFor) return;          // not before the picture wakes: nothing of it loads with the page
    signedFor = print; signer = whyNot = null; live.clear(); if (!print) { finding = null; return feed(true) }          // the picture for the person before goes at once, before the lookup
    const now = finding = lookUp(print, press).then(s => { if (finding === now) { finding = null; whyNot = null; if (s?.say) { whyNot = s; status(el.prog, s.say); s = null } signer = s; feed(true); if (added) draw() } }) }
/** For the home page, which loads this at the first touch: what was dropped, pasted or typed before is not lost. */
export const given = (picked, entries) => takeAny(picked, entries), typed = text => fromStart(text)
$$('input[name=via]').forEach(r => r.addEventListener('change', e => { if (e.isTrusted) viaChosen = true; $(`input[name=where][value=${r.value}]`).checked = true; byDefault(); draw() }))      // the cards choose the place (issue 385)
const toSecret = () => { const r = $('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change')); toStage('secret'); el.secret.focus() }
$('#try-secret').addEventListener('click', toSecret)
$('#try-google').addEventListener('click', () => { google.radio.checked = true; more.open = true; draw(); $('#google-sign-in').focus() })
/** The count goes along while the person types. What is wrong is said once, and stays until it fits. */
function count() {
    const room = both() ? added.room() : ROOM, n = new TextEncoder().encode(el.secret.value.normalize('NFC')).length, over = n - room          // with files, the words go in a zip and may be longer (#844)
    el.count.textContent = `${number(n)} of ${number(room)} bytes${over > 0 ? `: ${number(over)} too many` : ''}`
    el.count.classList.toggle('error', over > 0)
    const near = n > room * 0.8; el.count.classList.toggle('hidden', !near); $('#secret-note').classList.toggle('hidden', !near)      // only near the limit (issue 385)
    if (over <= 0) { el.secretSays.textContent = ''; el.secret.removeAttribute('aria-invalid') }
    else if (el.secretSays.dataset.long !== 'yes' || !el.secretSays.textContent) {
        el.secretSays.replaceChildren('This is too long for a picture. Make it shorter, or ', job.what ? h('a', { href: '/send/' }, 'send it as a file') : 'send it as a file', '.')
        el.secret.setAttribute('aria-invalid', 'true')
    }
    el.secretSays.dataset.long = over > 0 ? 'yes' : 'no'
    return over
}
el.secret.addEventListener('input', () => { wakeUp(); count(); feed(); if (el.secret.value) tell('pass-a-password', 'type') })

// ---------- the picture is the message, all the time while somebody types (issue 406) ----------
const canCopy = !!(navigator.clipboard?.write && window.ClipboardItem), canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [new File([], 'send-secret.png', { type: 'image/png' })] })
const liveBox = $('#live'), liveSays = $('#live-says'), KIND = { id: 'drawn', shape: 'drawn' }, ART = { drawing: 0, mood: 0 }
const SAYS = { example: 'An example, until you type', making: 'Making it', ready: 'Ready. This is your message.', long: 'Too long, so there is no picture', words: 'Choose better words for the passphrase', person: 'Choose the person first', error: 'There is no picture' }
let live = null, waking = null, counted = false
/** The code that makes it comes when somebody begins with a secret, and not with the page. A page for one job begins with the first touch of its form. */
function wake() {
    if (liveBox.dataset.on !== 'yes') { liveBox.dataset.on = 'yes'; if (job.what) $('#go-row').before(liveBox); liveBox.classList.remove('hidden') }
    return waking ??= allHere('secret/live.mjs').then(() => import('../secret/live.mjs')).then(m => {
        live = m.keepCard({ image: $('#live-card'), limit: ROOM, name: 'send-secret.png', pause: 900, gap: 1000, still: true, changed: (state, more) => { liveSays.textContent = SAYS[state === 'making' && more === 'example' ? more : state] ?? '' }, taken: (card, way) => { if (way === 'drag') hand('drag') } }); awake = true; signFor(); feed(true); return live
    }).catch(e => { waking = null; liveBox.classList.add('hidden'); throw e })
}
function wakeUp() { if (what() === 'secret' && !el.form.classList.contains('hidden')) wake().catch(() => {}) }
/** "Send it as a vault key" (#536): only for one person, and only when the box holds nothing but a key like that. Its code comes then, and not with the page. */
let vaultKey = null, askedKey = false
function offerVaultKey() {
    const text = el.secret.value, on = /^\s*\w{24,90}:[a-z0-9]{4,24}\s*$/.test(text) && what() === 'secret' && who.opens() === 'person' && !!who.now().person && !testAgent(who.now().person.print) && !both()
    if (vaultKey) vaultKey.show(on, text); else if (on && !askedKey) { askedKey = true; allHere('app/send-vault-key.mjs').then(() => import('./send-vault-key.mjs')).then(m => { vaultKey = m.start(el.secretSays, cfg.endpoint, () => feed()); feed() }).catch(() => { askedKey = false }) }
}
/** What stands in the form now. */
const chosenNow = () => ({ text: el.secret.value, template: { id: '' }, ...vaultKey?.now(el.secret.value), days: Number($('#secret-days').value), kind: KIND, artwork: ART, ...who.now(), sign: signer && ((t, tpl) => signer.wrap(t, tpl).catch(e => { status(el.prog, 'It could not be signed, so no picture was made. Try once more.', 'error'); throw e })) })
function feed(soon) { offerVaultKey(); if (!finding && live && what() === 'secret' && !el.form.classList.contains('hidden')) live.set(chosenNow(), { soon }) }
if (job.what) for (const ev of ['focusin', 'input']) el.form.addEventListener(ev, e => { if (!e.target.closest('button, summary')) wakeUp() })          // not from a press on a button: the picture would come under the finger, and the press be lost
/** A secret counts once, when it goes out for the first time: copied, shared, saved or dragged. Never a draft. */
let taken = false          // did the picture that stands there leave this page, copied, shared, saved or dragged?
const out = () => { taken = true; signer?.out(); if (!counted) { counted = true; tally('secret.made'); used('secret') } }
/** For the list of what was used, usage/log.mjs, where somebody switched it on: a step of a job is done, or it stopped or failed (#82). Nobody listens otherwise. */
function tell(...detail) { document.dispatchEvent(new CustomEvent('send-job', { detail })) }
/** The number at the top (#82). */
const used = kind => { import('./credit.mjs').then(m => m.note(kind)).catch(() => {}) }
/** The picture of what is chosen now. While the signer is still looked up it waits for that: a press in that moment made one that was not signed, and nobody was told. */
const liveCard = async () => { const l = await wake(); while (finding) await finding; return l.ready() }
/** What starts in the press itself, because some browsers only allow it there. The picture may still be on its way: then a promise goes in. */
function start(way) {
    const card = live?.now() ? Promise.resolve(live.now()) : liveCard(), file = live?.now()?.file; card.catch(() => {})
    const go = { copy: () => { const f = file ?? card.then(c => c.file); f.catch?.(() => {}); return navigator.clipboard.write([new ClipboardItem({ 'image/png': f })]) }, share: async () => navigator.share({ files: [file ?? (await card).file] }), save: async () => { const f = file ?? (await card).file; saveAs(f, f.name, 'image/png') }, drag: async () => {} }[way]
    const done = go().then(() => ({ ok: true }), error => ({ error })); return { way, card, done }
}
let way = null                                             // the press that goes on now
function hand(to) { if (busy) return; way = to; el.form.requestSubmit() }
/** #963: "Send it to <name> in Messages": its code is in to-messages.js, loaded only when a person is chosen for a secret and this persona has
 *  Messages, so that /send/ stays within its budget. */
let toMessages = null
const messagesOn = () => { try { return !!accountNow()?.storage.getItem('send.sgit.ai.feedback') } catch { return false } }
/** The picture as Save gives it, at the press: to an agent of ours with the tick "Your key goes with it", signed first if it was not yet (#963). */
async function pictureNow() { if (what() === 'secret' && !signer && who.now().person?.along) { signedFor = ''; signFor(true); await finding } return (live?.now() ?? await liveCard()).file }
function messagesWay() {
    if (!toMessages && !(what() === 'secret' && who.now().person?.to && messagesOn())) return Promise.resolve()
    return (toMessages ??= import('./to-messages.js').then(m => m.start({ $, h, bytesLabel, el, who, what, wake, out, live: () => live, busy: () => busy, made: pictureNow }))).then(m => m.way())
}
$('#live-share').addEventListener('click', () => hand('share')); $('#live-save').addEventListener('click', () => hand('save'))

el.form.addEventListener('submit', async e => {
    e.preventDefault()
    const to = way ?? (canCopy ? 'copy' : 'save'); way = null
    if (busy || el.go.disabled || !secretFits()) return
    if (globalThis.sendFirst?.pending) { try { await google.along(globalThis.sendFirst); Object.assign(cfg, settings(send)) } catch { /* sent without a persona, as before */ } }          // sending is a first act: the persona in memory is kept now (#843)
    if (what() === 'secret' && !signer && who.now().person?.along) { signedFor = ''; signFor(true); await finding }          // to one person, with the tick "Your key goes with it": made now, if there was none (#963)
    if (!askFirstForWhom()) return                                                          // from one person to everybody: never without a question that names them (Issues__Send #844)
    const secretNow = what() === 'secret' && who.now(), gone = secretNow && secretNow.words !== '' && secretNow.person !== null && !both() && start(to)
    if (what() === 'file' && google.radio.checked && !google.signedIn()) { google.signIn().then(() => { if (google.signedIn()) el.form.requestSubmit() }, () => {}); return }      // the window opens in this press; then it goes on by itself
    busy = true; begun = usedFree = false; draw(); newBadges(); let view = null; if (what() === 'secret' && !both()) tell('pass-a-password', 'picture'); else tell('send-a-file', 'encrypt')
    el.result.classList.add('hidden')
    status(el.prog, '')
    try {
        const pending = what() === 'file' && looking
        if (pending) {                                       // a moment more, because a private key must not go out. A slow connection does not hold the file back
            status(el.prog, 'Looking at the picture first…')
            if (await Promise.race([pending, new Promise(ok => setTimeout(ok, 3000))])) return status(el.prog, '')
            latest++; looking = null; status(el.prog, '')
        }
        if (what() === 'file') { el.picture.replaceChildren(); if (await looked?.wait === null && /^(\xff\xd8\xff|\x89PNG|RIFF....WEBP|....ftyp|II\*|MM\0)/s.test(String.fromCharCode(...new Uint8Array(await files[0].slice(0, 12).arrayBuffer())))) return status(el.prog, 'We could not look at this photo, so its hidden data is still in it. Nothing was sent. Load the page again.', 'error') }          // a photo goes without its hidden data: wait until it is off
        const how = await who.read()                                                        // who can open it, for lock.js
        const where = $('input[name=where]:checked').value
        const secret = what() === 'secret'
        if (secret && both()) {          // words and files in one picture, for one person (#844): one zip, as a file for one person goes
            view = watch(); await allHere('app/picture-file.js', ...MAKING); const P = await import('./picture-file.js'), { file, inPicture } = await added.zip(el.secret.value, P.MOST), counts = { files: [...added.files()], bytes: file.size, kind: 'archive' }
            if (inPicture) { over = await P.sent({ send, file, how, view, box: el.result, look: null, again: againRow(), called: added.called(el.secret.value) }); status(el.prog, ''); showIt(over.heading); counted853({ ...counts, way: 'picture' }); used('file') }          // the words with the files are one thing sent, as a file in a picture is
            else { const next = handCode(), sent = await sendTransfer(file, how, view); await handOverFile(file, how, sent, await next, added.called(el.secret.value)) }
        }
        else if (secret) { if (await makeSecret(how, gone) === false) return }
        else {
            view = watch(); const words = how.opens === 'person' && line?.said?.(), items = bundle?.items ?? [{ path: files[0].name, file: files[0] }], file = words ? await line.zip(items) : files[0], next = ['vault', 'picture'].includes(where) ? null : handCode()          // most often it is here already: fileStage()
            if (where === 'picture') { await allHere('app/picture-file.js', ...MAKING); over = await (await import('./picture-file.js')).sent({ send, file, how, view, box: el.result, look: looked?.file === files[0] ? looked.node : null, again: againRow(), ...words && { called: line.called(items.length) } }); status(el.prog, ''); showIt(over.heading); counted853({ files: bundle ? bundle.items.map(i => i.file) : [files[0]], bytes: file.size, way: 'picture', kind: bundle ? 'archive' : undefined }); used('file') }
            else if (where === 'vault') await sendVault(bundle ? bundle.items : files.map(file => ({ path: file.name, file })), view)
            else { const sent = await (where === 'google' ? google.send(file, how, view) : sendTransfer(file, how, view)); await handOverFile(file, how, sent, await next, words ? line.called(items.length) : undefined) }
            if (!['picture', 'google'].includes(where)) tell(null, 'own-key')          // it went, and the number loses nothing: with an access key it is paid already
        }
        if (secret) who.clear()                                 // for a file the words are still needed: they go with the next one
        if (!job.what) noteIt(secret, how)                       // a page for one job keeps no badges
    } catch (err) {
        const ours = what() === 'file' && !google.radio.checked        // Google has words of its own
        tell(null, view?.signal.aborted ? 'stopped' : 'failed'); if (fileGone(err)) $('#file').value = ''          // else choosing the same file again is no change for the browser, and it gives the old one
        if (view?.signal.aborted) status(el.prog, err.why === 'stopped' ? err.message : 'Stopped. Nothing was sent.')          // Cancel. The file is still chosen
        else if (usedFree && err.code === 'EAUTH') {
            status(el.prog, '', 'error'); el.prog.append(...noneLeft(begun ? 'The sending was not finished, so there is no link. ' : 'Nothing was sent. '))
            el.free.className = 'sg-warn'; el.free.textContent = 'No free files are left for now.'
        } else if (!err.shown) failed(el.prog, err, ours && noAnswer(err) ? `No connection to the server. ${begun ? 'The sending was not finished, so there is no link.' : 'Nothing was sent.'} Try again.` : undefined)
    } finally { view?.end(); busy = false; draw(); if (view?.signal.aborted) el.go.focus() }
})

// ---------- while a file goes: the box is about that and nothing else (issue 418) ----------
const megabytes = (n, all) => all < 1048576 ? `${Math.floor(n / 1024)} of ${Math.ceil(all / 1024)} KB` : `${all < 10485760 ? (n / 1048576).toFixed(1) : Math.floor(n / 1048576)} of ${all < 10485760 ? (all / 1048576).toFixed(1) : Math.ceil(all / 1048576)} MB`
/** Shows the preview, a bar and Cancel, and hides the rest: site.css. step(name): what is done now, with no number. bytes(n, all, lost): how much is on its way. signal: the person pressed Cancel. */
function watch() {
    const stop = new AbortController(), bar = $('#send-bar'), cancel = $('#send-cancel'), STEPS = { encrypt: 'Encrypting', key: 'Encrypting', create: 'Sending', upload: 'Sending', complete: 'Almost there' }
    let said = ''
    const say = (text, value) => { if (text !== said) status(el.prog, said = text); bar.setAttribute('aria-valuetext', text); if (value === undefined) bar.removeAttribute('value'); else bar.value = value }
    let waiting
    const pressed = () => {
        if (over || cancel.disabled) return
        const requested = forFriend('Cancellation requested')
        $('#stage-title').textContent = requested
        bar.setAttribute('aria-label', requested)
        el.prog.setAttribute('aria-live', 'polite')
        say(forFriend('Stopping'))
        el.prog.setAttribute('tabindex', '-1')
        cancel.disabled = true
        el.prog.focus()
        // A slow stop is not a result. Only the existing send path can settle it.
        waiting = setTimeout(() => {
            if (!over) say(forFriend('Cancellation is still unconfirmed. Check your connection and keep this tab open.'))
        }, 8000)
        stop.abort()
    }
    bar.setAttribute('aria-label', forFriend('Sending the file'))
    cancel.disabled = false; cancel.addEventListener('click', pressed); el.form.dataset.sending = 'yes'; $('#stage-title').textContent = forFriend('Sending'); say('Encrypting'); let over = false; askFirst(cancel, () => over); cancel.focus({ preventScroll: true }); el.form.scrollIntoView({ block: 'nearest' })
    return {
        signal: stop.signal,
        step: name => { if (!stop.signal.aborted) say(STEPS[name] ?? 'Sending') },
        // The numbers change often. A screen reader hears that it is sending, and reads the bar when the person asks for it
        bytes(n, all, lost) { if (stop.signal.aborted) return; el.prog.setAttribute('aria-live', lost ? 'polite' : 'off'); say(lost ? lost === 'google' ? 'Google has a problem. Trying again.' : 'The connection was lost. Carrying on from where it stopped.' : n >= all ? 'Almost there' : `Sending, ${megabytes(n, all)}`, all ? n / all : 0) },
        made(f) { if (!stop.signal.aborted) say(`Making the picture, ${Math.floor(f * 100)}%`, f) },
        last() { cancel.disabled = true },
        end() {
            over = true
            clearTimeout(waiting)
            cancel.removeEventListener('click', pressed)
            delete el.form.dataset.sending
            el.prog.removeAttribute('aria-live')
            if (stop.signal.aborted) {
                el.prog.removeAttribute('tabindex')
                bar.setAttribute('aria-label', forFriend('Sending the file'))
            }
            if (stageNow() === 'file') $('#stage-title').textContent = titleOf('file')
        },
    }
}
/** The code of the page after the sending, hand-over.js and all that makes the picture. It is asked for when a file is chosen, before the line is full of the file, and again when it did not come: null after the last time. */
let handing = null
const handCode = () => handing ??= (async () => {
    for (const wait of [0, 1000, 3000]) {
        if (wait) await new Promise(ok => setTimeout(ok, wait))
        if (!await came(MAKING)) continue
        try { return await import('./hand-over.js') } catch { /* once more */ }
    }
    handing = null; return null
})()
/** The page after a file was sent. The file is saved already, so when the picture cannot be made now, the person presses once more: nothing is sent again. The link with the key in it is only behind a line (issue 299). */
async function handOverFile(file, how, sent, code, called) {
    const node = looked?.file === file ? looked.node : null
    try {
        over = await code.handOver({ send, cfg, who, whoBox, file, look: node, how, sent, called, box: el.result, again: againRow() })
        showIt(over.heading)
    } catch {
        whoBack(); const key = sent.locked.keyPart, google = sent.address.startsWith('g.') && await import('./google.js').catch(() => null), link = google ? google.googleLink({ openUrl: openUrl(), fileId: sent.address.slice(2), key }) : sent.address.startsWith('g.') ? `${openUrl()}#${sent.address}/${key}` : send.link.transferLink({ openUrl: openUrl(), transferId: sent.address, key })
        const heading = h('h2', { tabindex: '-1' }, `${sent.address.startsWith('g.') ? 'Saved in your Drive' : 'Saved on the server'}. The picture is not made yet`), says = h('p', { class: 'progress', role: 'status', id: 'picture-again-says' })
        const again = button('Make the picture', async () => { again.disabled = true; status(says, 'Making the picture…'); const more = await handCode(); if (!more) { again.disabled = false; return status(says, 'It did not come. Check your connection, and press once more. Your file is safe.', 'error') } handOverFile(file, how, sent, more, called) }, 'big', { id: 'picture-again' })
        el.result.replaceChildren(heading, h('p', {}, h('strong', {}, file.name), ' ', h('span', { class: 'muted' }, bytesLabel(file.size))),
            h('p', {}, 'Your file is saved, encrypted, and nobody knows of it yet. A part of this page did not arrive, so there is no picture to give away. Press here: nothing is sent again.'), h('p', { class: 'row-actions' }, again), says,
            h('details', { class: 'more', id: 'old-link' }, h('summary', {}, 'One link with everything in it'), h('p', { class: 'muted' }, 'The key stands in the address, after the #. So it stays in the history of every browser that opens it, and in the chat. The picture is the better way.'), h('p', { class: 'row-actions' }, copyButton(link, 'Copy link', 'secondary'))),
            sent.back ? h('details', { class: 'take-back' }, h('summary', {}, 'Take it back, now or later'), sent.back) : '', againRow())
        showIt(heading)
    }
}
/** "Who can open it?" and the look at the file go back into the form. The bare key leaves the memory of the page. */
function whoBack() {
    if (!over && whoHome.nextElementSibling === whoBox) return
    over?.close(); over = null; whoHome.after(whoBox); if (looked?.node) lookPlace.replaceChildren(looked.node); who.clear()
}
/** After "Take it back": what happened, and the form under it, with the same file. */
function backWith(...nodes) { whoBack(); el.result.replaceChildren(...nodes); status(el.prog, ''); el.form.classList.remove('hidden'); draw() }

/** The badges (badge-keep.js), when the work is done. Nothing about the secret, the file or the person goes there. Your own key is not somebody else's. */
async function noteIt(secret, how) {
    const forOne = how.opens === 'person' && !await myKeys.get(how.to.fingerprint).catch(() => null) ? ['for-one-person'] : []
    const K = await import('./badge-keep.js'); newBadges(secret ? K.lockedSecret(...forOne) : K.earn(...forOne))
}

function secretFits() {
    if (what() !== 'secret') return true
    if (count() <= 0) {
        if (el.secret.value.trim() || both()) return true
        el.secretSays.textContent = 'Type or paste your secret first.'
    }
    el.secret.setAttribute('aria-invalid', 'true'); el.secret.focus()
    return false
}

const MESSAGE = {
    open: 'Please do not pass the picture on.',
    passphrase: 'It asks for a passphrase. I will tell you that another way.',
    person: 'Use the browser that has your key.',
}
/** A secret is in its picture, so nothing is uploaded, and nothing is kept: not in your keys, and not in this page. It is in no address either. */
async function makeSecret(how, gone) {
    const days = Number($('#secret-days').value), { opens } = how
    status(el.prog, 'Making the picture, in this browser…')
    const kept = await gone?.card?.catch?.(() => null), went = await gone?.done          // no card: this browser changes pictures, or our code did not come. Then it goes as text
    if (kept && went?.error?.name === 'AbortError') { status(el.prog, 'Nothing was shared.'); return false }
    if (kept?.words) how = { ...how, passphrase: kept.words }
    if (!kept && opens === 'person') await knowSigner(how.to.fingerprint, !!how.along)
    const { text: goes, template, sign } = chosenNow(), signed = !kept && opens === 'person' && sign ? await sign(goes, template.id) : null, sealed = kept?.block ?? await lockSecret(send, signed?.text ?? goes, how, days ? new Date(Date.now() + days * 86400e3) : null, signed?.template ?? template.id), print = how.to?.fingerprint, bare = opens === 'person' && !signer && whyNot ? h('p', { class: 'sg-warn', id: 'not-signed' }, whyNot.say) : '', name = (print && testAgent(print)) || '', page = PAGE
    const { endsAt } = send.secret.inspect(send.secret.fromText(sealed))          // the end that is in it, and that /open/ says: it is rounded up, so near midnight it can be a day later than the one asked for
    const card = { which: 'drawMessage', bytes: send.secret.fromText(sealed), opens, print, name, title: opens === 'person' ? template.forOne : undefined, until: untilLine(endsAt), filename: 'send-secret.png', image: true }
    const made = await (kept ? asImage(kept.file, kept.alt).then(canvas => ({ canvas, file: kept.file, bytes: kept.bytes })) : makePicture(card)).catch(e => ({ wrong: e })); made.block = sealed
    el.secret.value = ''; count(); live?.clear(); liveBox.classList.add('hidden')
    if (went?.ok) out(); const said = went?.ok && opens === 'open' && !made.wrong          // who can read it stood above the button that was pressed: once is enough (#1324)
    status(el.prog, '')

    const says = h('p', { class: 'progress', role: 'status', id: 'picture-says' }), heading = h('h2', { tabindex: '-1' }, made.wrong ? 'Your secret is encrypted. Send it as text' : opens === 'passphrase' ? 'Now say these words to them' : 'Now send it to them')
    if (kept) status(says, went?.ok ? { copy: 'Picture copied. Paste it in the chat.', share: 'Picture shared.', save: 'Picture saved. Send it in any chat.', drag: 'You dragged the picture out of this page.' }[gone.way] : gone.way === 'copy' ? 'Not copied. Press Copy once more, or save the picture.' : gone.way === 'share' ? 'The picture is ready now. Press Share once more.' : 'Not saved. Press Save once more.', went?.ok ? 'ok' : 'error')
    const message = h('textarea', { id: 'message', rows: '5', readonly: true }), text = h('textarea', { id: 'locked-text', class: 'mono', rows: '4', readonly: true, translate: 'no', spellcheck: 'false' })
    const withThem = how.opens === 'person' && how.to.known && !name && how.to.label          // the name that this person gave them, in their contacts (#844)
    message.value = forFriend(`I sent you a ${withThem ? 'message' : 'secret'} as a ${made.wrong ? 'block of encrypted text. Copy all of it, and paste it here' : 'picture. Save the picture, then open it here'}: ${page}\n${MESSAGE[opens]}`); text.value = sealed
    if (made.canvas) made.canvas.id = 'secret-picture'
    let given = () => {}          // the steps go on, once they are there
    const ways = made.canvas && handOut(made, says, { share: 'share-picture', copy: 'copy-picture', save: 'save-picture' }, by => { out(); given(by) })
    const long = !endsAt ? 'It has no end date.' : endsAt - Date.now() <= 90000000 ? `Our page opens it until ${endsAt.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}, your time.` : `Our page opens it until ${lastDay(endsAt)}, and may open it up to two days longer.`
    const sides = name && (await import('./as-agent.js')).demoSecret(send, print, sealed, made)              // for a test agent only
    if (sides) card.redrawn = sides.draw
    const asText = [h('label', { for: 'locked-text' }, 'The encrypted text'), text, row(copyButton(sealed, 'Copy the encrypted text', 'secondary', { id: 'copy-locked' })), h('p', { class: 'muted' }, `It holds the same as the picture. They paste it at ${page}`)]
    asText[2].firstChild.addEventListener('click', out)
    // ---------- the picture is made: three steps, as after a file (#839). Without their code the page below is there, whole, and with no steps ----------
    const S = made.canvas && await Promise.all([import('./after-steps.js'), import('./send-look.js').then(m => m.styled())]).then(([m]) => m, () => null)
    if (S) {
        const chat = S.inChat(), show = () => { const u = URL.createObjectURL(made.file); chat.img.onload = chat.img.onerror = () => URL.revokeObjectURL(u); chat.img.src = u }, sentOne = S.sentIt(() => { steps.to(3); heading.focus({ preventScroll: true }) }), turn = h('p', { id: 'their-turn', class: 'hidden' }, 'This page does not learn when they open it. Ask them, in the chat.')
        const steps = S.giveSteps((n, by) => {
            heading.textContent = n === 3 ? 'Done. Now it is their turn' : n === 1 ? 'Now give them the picture' : by === 'copy' ? withThem ? `Now paste it in your chat with ${withThem}` : 'Now paste it in your chat' : withThem ? `Now send it in your chat with ${withThem}` : 'Now send it in your chat'
            sentOne.classList.toggle('hidden', n === 3); turn.classList.toggle('hidden', n !== 3)
        })
        given = by => { if (steps.now === 1) steps.to(by === 'share' ? 3 : 2, by) }
        const drawings = otherDrawings(made, card, says, ways[0]), redrawn = card.redrawn; card.redrawn = (...x) => { show(); steps.to(1); return redrawn?.(...x) }
        steps.fill(1, ways[0].querySelector('.btn').textContent, h('div', { class: 'as-picture' }, made.canvas), ...ways, says)
        steps.fill(2, 'Paste it in your chat with them', chat.node, h('label', { for: 'message' }, 'A message to go with it'), message, row(copyButton(message.value, 'Copy the message', 'secondary', { id: 'copy-message' })), sentOne)
        steps.fill(3, 'They open it', S.theirPage(null, withThem ? 'Your message' : 'Your secret'), h('p', {}, h('strong', {}, 'They open it here:'), ' ', h('span', { class: 'mono', id: 'opens-at' }, page)), turn)
        el.result.replaceChildren(h('div', { class: 'sent-top' }, h('div', {}, heading, h('p', { id: 'sent-name' }, `Your ${withThem ? 'message' : 'secret'} is encrypted, and in this picture. This page kept no copy.`))), said ? '' : whoLine(how, 'picture'), bare, steps.node, againRow(), sides ? sides.box : '',
            h('div', { class: 'after-two' }, h('section', { class: 'after-box', id: 'result-main' }, h('h3', {}, 'Change how it goes'), drawings, h('details', { class: 'as-text' }, h('summary', {}, 'They cannot see a picture, or it is for an AI agent?'), asText)),
                h('section', { class: 'after-box how-long' }, h('h3', {}, 'How long it works'), h('p', {}, long, ' Nobody can take it back. This page kept no copy.'))))
        show(); steps.to(went?.ok ? gone.way === 'share' ? 3 : 2 : 1, gone?.way); taken = !!went?.ok; askFirst(heading, () => taken); return showIt(heading)
    }
    const words = opens === 'passphrase', line = said ? '' : whoLine(how, made.wrong ? 'text' : 'picture', { under: !made.wrong })           // the picture first, and then the words
    el.result.replaceChildren(made.canvas ? says : '', heading, line, bare,
        made.wrong ? h('div', { class: 'as-text' }, h('p', { class: 'sg-warn', id: 'no-picture' }, made.wrong.code === 'EPICTURE' ? made.wrong.message : 'The picture could not be made in this browser.', ' Send this text, or try another browser.'), asText) : '',
        h('div', { class: 'two hand-out' }, made.canvas && h('div', { class: 'as-picture' }, made.canvas, otherDrawings(made, card, says, ways[0])),
            h('div', { id: 'result-main' },
                made.canvas && ways,
                h('p', {}, h('strong', {}, 'They open it here:'), ' ', h('span', { class: 'mono', id: 'opens-at' }, page)),
                h('label', { for: 'message' }, 'A message to go with it'), message, row(copyButton(message.value, 'Copy the message', 'secondary', { id: 'copy-message' })),
                h('details', { class: 'how-long' }, h('summary', {}, 'How long it works'), h('p', { class: 'muted' }, long, ' Nobody can take it back. This page kept no copy.')))),
        sides ? sides.box : '',
        made.wrong ? '' : h('details', { class: 'as-text' }, h('summary', {}, 'They cannot see a picture, or it is for an AI agent?'), asText),
        againRow())
    taken = !!went?.ok; askFirst(heading, () => taken)          // a picture that nobody took is nowhere else
    showIt(heading)
}

/** A send that went is counted (Issues__Send #853): number, size step, type and way, as four events apart. Its code comes only now. */
const counted853 = what => import('./files-count.js').then(m => m.countSent(what)).catch(() => {})
async function sendTransfer(file, how, view) {
    const free = freeKey(cfg), at = { endpoint: cfg.endpoint, accessToken: free ? free.key : cfg.token }, api = new send.SendTransfers(at), { signal } = view
    const chosen = Number(el.expires.value), days = free ? Math.min(chosen || free.days, free.days) : chosen, expiresAt = days ? Date.now() + days * 86400e3 : 0
    usedFree = !!free
    const locked = await orStop(signal, lockFile(send, file, how, { onProgress: view.step })), all = locked.payload.length
    // The steps of api.store(), one by one, so that Cancel can take back what was made. The secret for that is made here, and the server gets only its hash.
    const deleteSecret = send.crypto.bytesToBase64url(send.crypto.randomBytes(24)), deleteAuthHash = await send.crypto.sha256Hex(deleteSecret); let id = null
    try {
        view.step('create'); id = (await api.create({ fileSizeBytes: locked.size, maxDownloads: Number($('#downloads').value), expiresAt, deleteAuthHash })).transfer_id
        if (!id) throw Object.assign(new Error('The server gave no place for the file. Try again.'), { code: 'EPROTOCOL' })
        signal.throwIfAborted(); begun = true; view.bytes(0, all)
        await new send.SendTransfers({ ...at, fetch: wire({ signal, sent: n => view.bytes(Math.min(n, all), all) }) }).upload(id, locked.payload)
        view.step('complete'); await api.complete(id); signal.throwIfAborted(); view.last()
    } catch (e) {
        if (!signal.aborted) throw e
        const gone = !id || await api.remove(id, deleteSecret).then(() => true, x => x.code === 'ENOTFOUND')
        throw Object.assign(new Error(gone ? 'Stopped. Nothing was sent.' : `Stopped, but we could not remove the encrypted file from ${new URL(cfg.endpoint).host}. Nobody has a link to it${days ? ', and it ends by itself' : ''}.`), { why: 'stopped' })
    }
    if (free) { el.free.className = 'sg-note'; el.free.textContent = freeLine }          // there are some again
    counted853({ files: bundle ? bundle.items.map(i => i.file) : [file], bytes: file.size, way: 'direct', kind: bundle ? 'archive' : undefined })
    status(el.prog, `Sent: ${bytesLabel(all)} of ciphertext. The server has the bytes, not the name, not the key.`, 'ok')
    // The keyring is plain text. For a locked key it holds what was handed over, and never the bare key: hand-over.js changes it when the person chooses another way.
    const label = how => file.name + lockedHow(how), entry = cfg.ring.add({ kind: send.KEYRING_KINDS.TRANSFER, label: label(how), value: `${id}/${locked.keyPart ?? ""}`, transferId: id, link: send.link.transferLink({ openUrl: openUrl(), transferId: id }), deleteSecret, endpoint: cfg.endpoint, size: file.size, ends: expiresAt, most: Number($('#downloads').value) })
    return { address: id, place: 'send', until: untilLine(expiresAt || null).replace(/^Our page opens it/, 'It works'), note: days ? `It works for ${days} day${days > 1 ? 's' : ''}.` : 'It has no end date.', locked, entry, label,
        back: onlyHere() ? h('p', { class: 'muted' }, 'It is not in your list, so it cannot be stopped later from here. It ends by itself.') : h('p', { class: 'muted' }, 'It is in ', h('a', { href: '/sent/' }, 'your list'), free ? ' on this device. To stop it before it ends, you need an access key of your own.' : ' on this device. You can stop it there.') }
}

async function sendVault(picked, view) {
    const { signal } = view, left = () => { if (signal.aborted) throw Object.assign(new Error(choice === 'new' && begun ? `Stopped. The files are not in it, but the new vault "${label}" is in your keys. You can forget it there.` : 'Stopped. Nothing was added to the vault.'), { why: 'stopped' }) }
    await send.vault.ready()
    const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
    let vault, vaultKey, readKey, label
    const choice = el.vaultPick.value
    if (choice === 'new') {
        label = $('#vault-name').value.trim() || `Vault ${new Date().toISOString().slice(0, 10)}`
        view.step('encrypt')
        ;({ vault, vaultKey, readKey } = await send.vault.createVault(sg, { name: label }))
        begun = true
        cfg.ring.add({ kind: send.KEYRING_KINDS.VAULT_KEY, label, value: vaultKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
        cfg.ring.add({ kind: send.KEYRING_KINDS.READ_KEY, label: `${label} (read)`, value: readKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
    } else {
        const entry = cfg.ring.get(choice)
        label = entry.label
        view.step('encrypt')
        vault = await send.vault.openVault(sg, entry.value)
        vaultKey = entry.value
        readKey = await send.vault.readKeyOf(vault)
        begun = true
    }
    left(); view.bytes(0, picked.reduce((n, { file }) => n + file.size, 0))
    const w = await writeAll(send, vault, picked, { signal, done: view.bytes })
    left(); view.step('complete'); view.last()          // from here on it is one step that nobody can stop halfway
    const p = await send.vault.publish(vault)
    counted853({ files: picked.map(p => p.file), bytes: picked.reduce((n, { file }) => n + file.size, 0), way: 'several' })
    status(el.prog, `Committed ${w.added} new and ${w.updated} updated file(s) to "${label}"${p.merged ? ', merged with what another device had published' : ''}.`, 'ok')
    const link = send.link.vaultLink({ openUrl: openUrl(), credential: readKey })
    showResult({ link, title: `"${label}" has the file(s)`, note: 'This link carries the read key: anyone with it can read every file and every version, and nobody can change anything. The vault key stays in your keys.',
                 extra: [h('p', {}, 'Clone it with sgit: ', h('code', { class: 'mono' }, `sgit clone ${readKey}`)), h('p', { class: 'muted' }, 'Open it in ', h('a', { href: '/vaults/' }, 'Vaults'), ' to add, update or share again.')] })
}

/** A vault with its link, and a file when hand-over.js did not arrive. how: who can open it. Without it, for a vault for example, `note` has to say that. */
function showResult({ link, title, note, extra, how }) {
    const muted = (...text) => h('span', { class: 'muted' }, ...text), strong = text => h('strong', {}, text), opened = more => h('a', { href: link, target: '_blank', rel: 'noopener', ...more }, more ? 'Open in a new tab' : link)
    const heading = h('h2', { tabindex: '-1' }, title)
    // Share and Copy first; the link small and cut in the middle; the QR code; Take it back behind one line (issue 385)
    const share = navigator.share && matchMedia('(pointer: coarse)').matches && button('Share the link', async () => { try { await navigator.share({ url: link }) } catch { /* not shared */ } }, '', { id: 'share-link' })
    const short = link.length > 56 ? link.slice(0, 34) + '…' + link.slice(-16) : link
    el.result.replaceChildren(heading, how ? whoLine(how) : '', h('div', { class: 'two' },
        h('div', { id: 'result-main' },
            row(share || '', copyButton(link, 'Copy link', share ? 'secondary' : '')),
            h('p', { class: 'link' }, h('a', { href: link, target: '_blank', rel: 'noopener', class: 'link-short', title: link }, short)),
            h('p', {}, muted(note))),
        h('div', {}, h('p', {}, strong('Scan to open')), qrOf(send, link), h('p', { class: 'muted' }, 'The QR code is the link, drawn here; nothing was sent to make it.'))),
        extra ? h('details', { class: 'take-back' }, h('summary', {}, 'Take it back, now or later'), extra) : '',
        againRow())
    showIt(heading)
}
function againRow() {
    const again = () => { begin(); (job.what ? el.secret : $('#drop')).focus() }      // the same as Start again; the person who was chosen stays (issue 385)
    return h('p', {}, button('Send another', again, 'secondary', { id: 'again' }))
}
function showIt(heading) { document.dispatchEvent(new CustomEvent('send-result', { detail: files[0] })); $('#send-form').classList.add('hidden'); el.result.classList.remove('hidden'); heading.focus() }      // the result takes the place of the box (issue 385)

// ---------- arriving with somebody's public key: as a note from another page, or in an old link to receive, #to.… ----------
async function arrive() {
    let wanted = null, note = null      // both notes are taken away first, whichever is used, so that neither is left for a later visit
    try { wanted = sessionStorage.getItem('send.sgit.ai.contact'); sessionStorage.removeItem('send.sgit.ai.contact') } catch { /* no storage */ }     // from "Send to them" on /contacts/, and not in the address
    note = takeNote()                   // only a note of the last minute
    if (job.to) return who.choose(job.to)
    if (wanted) { const to = await sendTo(wanted, 'contact'); if (to) return forContact(to) }          // the box first, and not the middle of More choices (Issues__Send #844)
    const at = note ? { kind: 'recipient', to: note } : send.link.parseFragment(location.hash), notice = $('#to-notice'), tell = text => { notice.textContent = text; notice.classList.remove('hidden') }
    if (at.kind === 'private-key') {
        history.replaceState(null, '', location.pathname)
        return tell('That link had a private key in it. We took it out of the address and kept nothing. A private key is only for its owner. Ask for the picture with their public key.')
    }
    if (at.kind !== 'recipient') return
    const to = await who.choose(at.to, note ? noteCard : null)
    if (to && testAgent(to.fingerprint)) { $('input[name=what][value=secret]').checked = true; draw() }          // what works with no access key
    const mine = to && !testAgent(to.fingerprint) && !!await myKeys.get(to.fingerprint).catch(() => null)          // one's own key, known by the keys this browser holds, never by a name (#1031, problem 4)
    if (mine) { const small = document.querySelector('input[name=who][value=person] + span small'); if (small) small.textContent = 'only where your key is: this browser, or your persona from its file' }
    tell(to && testAgent(to.fingerprint) ? `You came here to send something to ${testAgent(to.fingerprint)}, a test agent. Everybody can read it. Made-up content only.` : mine ? 'This is your own key. What you send now opens only where your key is: in this browser, or in your persona brought back from its file.' : to ? 'You came here with somebody\'s key. What you send now can be opened only by them.' : 'This link is damaged or incomplete. Ask the person for the picture with their public key.')
}
addEventListener('hashchange', arrive)
/** The access key can come while this page is open: in another tab, or in Settings and back again. */
const keyAgain = () => { const now = settings(send); if (now.endpoint === cfg.endpoint && now.token !== cfg.token) { cfg.token = now.token; if (cfg.token && !viaChosen && (google.radio.checked || pictureWay.checked)) transfer.checked = true; draw() } }      // a key that comes now: through Send, unless Google was chosen by the person (issue 385)
addEventListener('storage', keyAgain); addEventListener('pageshow', keyAgain)
/** "I have an access key": given here, and the file stays (Issues__Send #838). With Ctrl or Cmd it is the link to Settings. */
for (const a of $$('[data-key-here]')) a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault()
    import('./access-box.js').then(m => m.accessBox({ send, place: $('#key-here'), kept: () => { keyAgain(); viaChosen = true; transfer.checked = true; draw(); el.go.focus() } })).catch(() => { location.href = a.href }) })
addEventListener('pageshow', e => { if (e.persisted) feed(true) }); addEventListener('pagehide', e => { live?.clear(); el.secret.value = ''; line?.clear?.(); keep(''); if ($('#locked-text')) el.result.replaceChildren(); if (!e.persisted) { looked?.close?.(); over?.close() } })       // the picture and the text go too
const fill = () => { if (job.text) el.secret.value = job.text; count() }
if (job.what) $(`input[name=what][value=${job.what}]`).checked = true
fill()
if (job.who) who.start(job.who)
draw()
arrive()
const handed = passed(['card', 'answer', 'to']); if (handed?.noun === 'to') sendTo(handed.sealed).then(forContact); else if (handed) swapOpen(m => m[handed.noun === 'card' ? 'cardGiven' : 'answerGiven']({ send, bytes: Uint8Array.from(atob(handed.sealed), c => c.charCodeAt(0)), place: openCard, sendTo }))          // a key card, or its answer, that /open/ was given (pass-on.mjs). Here at the end: begin() needs all of this code first (it stopped the page after a swap on /open/)
if (el.input.files.length) takeAny([...el.input.files])   // chosen before this code was here, on a slow connection
if (what() === 'secret') toStage('secret')                  // a page for one job may have chosen it already
else if (startText.value.trim()) { if (document.activeElement === startText) whenReady(); else fromStart(startText.value) }  // typed before this code was here, and perhaps not ready yet
if (document.body.dataset.page === '/send/') window.sendEarly?.ready(f => takeAny([...f]))          // on / the home page's code takes them (../boot.js)
