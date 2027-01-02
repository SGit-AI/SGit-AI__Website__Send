/* open.js: with a link in the address this page is one card about that one thing; without one it takes a picture, a link or a text (387, 393). A secret that is not for one person goes on
 * to /secret/, which can talk to nobody (315). Nothing is uploaded. */
import { loadApi, settings, accountNow } from './api.js'
import { $, h, bytesLabel, saveAs, copy, button, row, status, failed, helpLink, late, noAnswer, ofFile } from './ui.js'
import { goTo } from '../for.js'
import { unlockKeyPart, unlockSecret } from './unlock.js'
import { testAgent } from './people.js'
import { parseGoogleLink } from './google.js'
import { openFile } from './open-file.js'
import { isPicture, inPicture, ask, about } from './picture.js'
import { unread } from './picture-wrong.js'
import { count as tally } from '../obs/count.js'
import { leaveNote, takeNote, small } from '../secret/pass-on.mjs'
import { given as inside, filesIn, fromData, mayHold, ADDRESS_SAYS } from '../secret/given.mjs'

const early = $('#early'), form = $('#manual-form')      // what was pressed before this code was here: open-first.js marked it
let takeEarly = f => { waiting.push(f); status($('#progress'), 'Got it. It opens as soon as this page is ready…'); $('#progress').classList.add('going') }; const waiting = []
window.sendEarly?.ready(f => takeEarly(f))          // before the API: what is dropped or chosen meanwhile waits here, with a sign that moves (../boot.js)
const chosenEarly = e => { if (e.target.id === 'open-picture' && e.target.files.length) { takeEarly([...e.target.files]); e.target.value = '' } }; document.addEventListener('change', chosenEarly, true)
const send = await loadApi().catch(e => { early.remove(); status($('#progress'), ''); throw e })
const cfg = settings(send)
const el = { box: $('#open-box'), prog: $('#progress'), manual: $('#manual'), form }
/** What the page is about when it is in the address: one card and nothing beside it. For everything else, the box for a new one stays. */
const LINKS = ['transfer', 'friendly', 'read-key', 'vault-key']
/** The two forms of the page: about one link, or for whatever somebody has. */
const about1 = on => document.documentElement.classList.toggle('o-link', on)
/** The title and the sentence of the card. Gives the title. */
/** The one next step after a file opened (#606). A press of it, or of the line for somebody with nothing to open, is counted as the step next.pressed: no band, no kind. */
const nextBack = on => { $('#next-back').hidden = !on }
for (const a of document.querySelectorAll('[data-next]')) a.addEventListener('click', () => { tally('next.pressed'); if (/^pt/.test(document.documentElement.lang) && !a.pathname.startsWith('/pt/')) a.href = '/pt' + a.pathname })          // both have a page of their own in Portuguese          // a press, and nothing about what was opened (#606)
const head = (title, words) => { $('#link-title').textContent = title; $('#link-words').textContent = words; $('#link-words').hidden = !words; return $('#link-title') }

/** The picture that was given stands large in the box while it is read and opened. It is drawn here, and goes with the next one. */
const chosen = $('#open-picture')                          // its label is the button, so it opens with no script
const given = $('#given'), another = $('#another'); let drawn = 0
another.addEventListener('click', () => { round++; forget(); about1(false); nextBack(false); showGiven(); newBadges(); el.box.replaceChildren(); status(el.prog, ''); history.replaceState(null, '', location.pathname); chosen.focus() })
async function showGiven(file) {
    const mine = ++drawn; given.hidden = another.hidden = true; given.width = given.height = 0; el.form.classList.remove('o-has')
    if (!file) return
    const picture = await createImageBitmap(file).catch(() => null)
    if (!picture || mine !== drawn) return picture?.close()
    const k = Math.min(1, 900 / picture.width); given.width = Math.round(picture.width * k); given.height = Math.round(picture.height * k)
    given.getContext('2d').drawImage(picture, 0, 0, given.width, given.height); picture.close(); given.hidden = another.hidden = false; el.form.classList.add('o-has')
}
const badgeLine = h('p', { class: 'badge-line', role: 'status' }); el.box.after(badgeLine)          // there and empty from the start, for a screen reader; the badges come only when one is earned (as on /send/)
const newBadges = ids => ids?.length ? import('./badge-shelf.js').then(m => m.quietLine(el.box, { line: badgeLine })(ids)) : badgeLine.replaceChildren()
/** A badge for a file that somebody sent. What this browser sent itself does not count. Never for a secret: there this page says that it keeps nothing. */
const openedFile = (own, current) => { if (current() && !cfg.ring.list().some(own)) import('./badge-keep.js').then(m => newBadges(m.earn('opened-one'))).catch(() => {}) }
/** What a person means: a link from a chat often has a full stop or a bracket at its end, or words around it. No link of ours ends in such a sign, but for "g.", a link to Google with nothing after it. */
const tidy = text => { const link = text.replace(/^[^]*#/, '#').split(/\s/)[0].replace(/(?:%[0-9a-f]{2}|[^\w-])+$/i, ''); return link === '#g' ? '#g.' : link }
let round = 0                                              // a slow answer for an earlier link says nothing any more
let forget = () => {}                                      // takes an opened secret out of the page and out of memory, and gives the address of an opened picture back
let wanted = null                                          // the address of the file whose link stands here and has no key: a picture brings it
let forPerson = false                                       // the picture with the key of a file was sealed for a person: open-file.js shows the words that came along (#844)
let record = null                                          // the record of a signed file, from its picture (issue 410): checked by open-file.js after the download
let half = null                                            // the picture with the key came first, and its link did not come yet: { part, key, as, file }
let pressed = false                                        // the next link was pasted here, and the person pressed Open
let before = { pressed: early.dataset.pressed === 'yes', focus: early.contains(document.activeElement) }; early.remove()          // for the link that the page came with, and for no other one
addEventListener('pagehide', () => forget())
/** Why something did not open, where the person looks: on a phone the words stood below the edge, and nothing seemed to happen (Issues__Send #1324). */
const inSight = () => {
    if (!el.prog.classList.contains('error') || !el.prog.offsetHeight) return
    const last = [$('#choose-picture'), el.prog].find(e => e.offsetHeight)          // the button for another picture, where it stands
    if (last.getBoundingClientRect().bottom > innerHeight || el.prog.getBoundingClientRect().top < 70) el.prog.scrollIntoView({ block: 'start' })
}
new MutationObserver(() => requestAnimationFrame(inSight)).observe(el.prog, { childList: true })
/** What one link may say on the page: nothing, once another one was opened after it. */
const voice = current => ({ say: (text, kind) => { if (current()) status(el.prog, text, kind) }, fail: err => { if (current()) failed(el.prog, err) } })

const missing = text => { $('#manual-says').textContent = text; if (text) { el.manual.setAttribute('aria-invalid', 'true'); el.manual.focus() } else el.manual.removeAttribute('aria-invalid') }
el.manual.addEventListener('input', () => missing(''))
el.form.addEventListener('submit', e => {
    e.preventDefault()
    const typed = el.manual.value.trim(), part = typed.includes('#') ? tidy(typed).slice(1) : typed, sealed = lockedText(typed)
    if (sealed) return give(sealed)
    if (!part) return missing(typed ? 'This link has nothing after the #. Paste the whole link.' : 'Paste a link or encrypted text first.')       // and an answer that is open already stays
    if (!typed.includes('#') && /^(https?:|send\.sg)/i.test(typed)) return missing('This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.')
    pressed = true; const before = location.hash; location.hash = '#' + part
    if (location.hash === before) run()                    // the same link again. Any other one is a hashchange, and that runs it
})
window.addEventListener('hashchange', () => run())
/** What another page handed on: an old link for one person from /secret/, its picture, small, or the key of a file, 'file', or 'own' from /keys/. */
const passed = () => takeNote(['person', 'file', 'own', 'look'])          // look: a picture from /tools/see-inside/ (#977), encrypted in this browser by photo-in.js, the key in the note
const fromNote = ({ sealed, noun, picture }) => { if (noun === 'look') return import('./photo-in.js').then(m => m.take(sealed)).then(got => got?.file ? takeEarly([got.file]) : status(el.prog, 'The picture did not come over. Choose it here.')).catch(() => {}); const file = picture && fromData(picture); if (noun === 'own') return run('#' + sealed, 'own'); if (noun === 'file') return fileKey(sealed, file); if (!file) return run(sealed, 'link'); showGiven(file); run(sealed, 'picture') }
window.addEventListener('pageshow', e => { const note = e.persisted && passed(); if (note) fromNote(note) })
const note = passed()
if (note && location.hash.length < 2) fromNote(note); else run()

/** The locked text of a secret, with other words around it or not, or null. The locked key of a file looks like it, and is a link. */
function lockedText(text) {
    const kind = send.link.parseFragment(text).kind
    return ['secret', 'unknown'].includes(kind) && !parseGoogleLink(text) ? send.link.findSecret(text) : null
}
/** Opens it from here, and leaves the address clean: nobody copies a secret out of it. */
function give(sealed) { el.manual.value = ''; history.replaceState(null, '', location.pathname); run(sealed) }

// ---------- a secret as a picture: chosen, dropped anywhere, or pasted. And its text: pasted or dropped anywhere ----------
const fromInput = () => { const files = [...chosen.files]; chosen.value = ''; if (files.length) takeGiven({ files, text: '' }) }
document.removeEventListener('change', chosenEarly, true); takeEarly = f => takeGiven({ files: [...f], text: '' }); if (waiting.length) { $('#progress').classList.remove('going'); waiting.splice(0).forEach(takeEarly) }
for (const ev of ['dragenter', 'pointerdown']) addEventListener(ev, () => { import('./picture-file-look.js').catch(() => {}) }, { once: true, passive: true })          // what reads a picture, before it is given
/** With no connection a page that is open already still reads a picture (Issues__Send #749). About 3 s after it stands there and is quiet, unless the browser
 *  asks to save data: the readers of a picture, then the page for secrets in a hidden frame, which shows a secret with no connection (it can talk to nobody;
 *  security, 29 Dec). Not part of the first load: tools/budget.json gives /open/ a limit "after" of its own. The viewers and photo tools stay lazy. */
const SECRET_SIGNAL = 'send.sgit.ai/take-the-note'
const NO_CONNECTION = 'There is no connection, and this page has not got what it needs to read a picture yet. The picture is not at fault: open it again once you are online.'
let getting = false
function getReady(asked) {
    if (navigator.connection?.saveData && !asked || document.documentElement.dataset.ready || getting || asked && document.getElementById('secret-frame')) return
    getting = true; document.getElementById('secret-frame')?.remove()
    Promise.all([import('./picture-file-look.js'), import('../secret/kinds/index.mjs'), import('../secret/picture.mjs'), import('../secret/carry.mjs'), import('../secret/pair.mjs'), import('../secret/pair-hold.mjs'), import('../secret/file-picture.mjs'), import('./file-key.js'), import('./viewers.js'), import('./photo-said.js'), import('../secret/photo-read.mjs'), import('../secret/photo-data.mjs')])          // asked about every file that opens; the viewers that viewers.js loads stay lazy
        .then(([, K]) => K.allHere()).then(() => { document.documentElement.dataset.readers = '1'; return new Promise(ok => {
            const f = h('iframe', { id: 'secret-frame', src: '/secret/', title: 'Our page for secrets', hidden: '' })
            const until = Date.now() + 60000, look = () => { let page = null; try { page = f.contentDocument } catch { /* an error page */ }          // the page itself counts as ready when its code runs, for the page can come and its code not; never a page of the browser that says it could not load
                if (page?.documentElement.dataset.waits) { f.dataset.ready = '1'; ok() } else if (!page?.getElementById('read') || !page.getElementById('broken')?.hidden || Date.now() > until) f.remove(); else setTimeout(look, 100) }
            f.addEventListener('load', look, { once: true })
            document.querySelector('main').append(f); getting = false
        }) }).then(() => { document.documentElement.dataset.ready = 'pictures'; $('#progress').after(h('p', { class: 'muted', id: 'offline-ready' }, "Ready: this page opens a picture with no connection too, unless it is for one person's key.")) }).catch(() => { getting = false })
}
;(window.requestIdleCallback ?? setTimeout)(() => setTimeout(() => getReady(), 3000))
addEventListener('online', () => setTimeout(() => { getting = false; getReady() }, 1000))          // a cut that ends: what did not come then comes now (cl-1.send.dev-ops)
/** Where a secret that needs no key of this browser is shown: never on this page itself (Issues__Send #749, security 29 Dec). A secret that opens with nothing is
 *  shown in the hidden frame of the page for secrets as soon as that is there, online too: one way, and no change of page that a weak connection can break.
 *  A secret with a passphrase goes to /secret/ itself, so that the words are typed under a page that can talk to nobody; only when our host does not answer
 *  within 2 s does it take the frame. With neither, slowLine() waits for whichever comes first. */
async function toSecretPage(words, opens, fromExample) {
    const mine = round, frame = () => document.querySelector('#secret-frame[data-ready]'); let host
    if (navigator.onLine && (!frame() || opens !== 'open')) host = await answers() || frame() || await import('./picture-file-look.js').then(m => m.slowLine({ status, line: el.prog, answers, getReady, over: () => frame() || mine !== round })).catch(() => {})
    if (mine !== round) return
    if (host === true) { status(el.prog, words); if (fromExample) location.replace('/secret/'); else location.href = '/secret/' }
    else if (frame()) inFrame(frame(), fromExample)
    else if (host !== false) status(el.prog, 'Open this picture again once you are online: our page for secrets, which can talk to nobody, has not come yet.', 'error')
}
function inFrame(f, fromExample) {
    // The frame shares this tab's Back list. Only the automatic example replaces its first step.
    f.toggleAttribute('data-auto-example', !!fromExample)
    el.box.replaceChildren(); status(el.prog, ''); given.hidden = true; given.width = given.height = 0; f.hidden = false; f.classList.add('shown'); f.contentWindow.postMessage(SECRET_SIGNAL, location.origin); f.scrollIntoView({ block: 'start' }); f.focus({ preventScroll: true })
}
function answers(within = 2000) { return new Promise(ok => { const i = new Image(); setTimeout(ok, within, false); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = `/assets/icon.svg?${Date.now()}` }) }          // a declaration, so that a note read before this line runs can use it; does our host answer now? navigator.onLine can say yes with no connection
chosen.addEventListener('change', fromInput)
const field = e => !!e.target.closest?.('input:not([type=file]), textarea')
document.addEventListener('dragover', e => { if (mayHold(e.dataTransfer, field(e))) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.body.classList.add('o-dropping') } })
for (const over of ['dragleave', 'drop']) document.addEventListener(over, () => document.body.classList.remove('o-dropping'))
document.addEventListener('drop', e => { if (mayHold(e.dataTransfer, field(e)) && !(e.dataTransfer.files.length && e.target.closest('input[type=file]'))) { e.preventDefault(); takeGiven(inside(e.dataTransfer)) } })
/** See ../secret/given.mjs. */
async function takeGiven(got) { const files = await filesIn(got), sealed = got.sealed || lockedText(got.text); if (files.length) picture(files); else if (sealed) give(sealed); else if (got.text.trim().startsWith(`${location.origin}/open/#`)) { el.manual.value = got.text.trim(); form.requestSubmit() } else status(el.prog, got.address ? ADDRESS_SAYS : 'There was no picture in that. Save the picture or take a screenshot of it, and choose that.', 'error') }
document.addEventListener('paste', e => {
    const got = inside(e.clipboardData)
    if (got.files.length || (!field(e) || !got.text) && (got.images.length || got.sealed) || !field(e) && (got.text || got.address)) { e.preventDefault(); takeGiven(got) }
})


const pastePicture = $('#paste-picture')
if (navigator.clipboard?.read) pastePicture.hidden = false
pastePicture.addEventListener('click', () => { const mine = ++round; import('./clip.js').then(m => m.paste({ current: () => mine === round, files: picture, sealed: give, link: to => { el.manual.value = to; form.requestSubmit() }, say: text => status(el.prog, text, 'error') })).catch(() => status(el.prog, 'That did not load. Press again.', 'error')) })

if (chosen.files.length) fromInput()                      // chosen before this code was here
else if (/^\?ex/.test(location.search)) { const mine = round; import('./example.js').then(m => m.example({ send, endpoint: cfg.endpoint, line: el.prog, open: f => mine === round && picture(f, { fromExample: true }) })) }
else if (form.dataset.pressed) { status(el.prog, ''); form.requestSubmit() }
delete form.dataset.pressed

async function picture(files, { fromExample = false } = {}) {
    const want = wanted, tell = (text, help) => { el.prog.classList.remove('going'); status(el.prog, text, 'error'); if (help) el.prog.append(' ', helpLink(help)) }
    let mine = round
    const clean = () => { mine = ++round; missing(''); forget(); about1(false); nextBack(false); showGiven(); el.box.replaceChildren(); newBadges(); el.manual.value = ''; history.replaceState(null, '', location.pathname) }
    if (!want) clean()                                       // else the card that asks for the key stays, until it is there
    if (files.length === 2) { await picture([files[0]]); return picture([files[1]]) }          // the two halves of a pair, given at once (#522)
    if (files.length > 1) return tell('That was more than one file. Choose the one picture that was sent to you.')
    if (!isPicture(files[0])) { const t = files[0].size < 1e5 && lockedText(await files[0].text()); return t ? give(t) : tell('There is no message from Send in this file. Choose the picture, or the encrypted .txt file, that you got.') }          // #415
    status(el.prog, 'Reading the picture, in this browser…'); el.prog.classList.add('going'); if (!want) showGiven(files[0])
    await new Promise(ok => setTimeout(ok, 30))            // so that the line above is on the screen
    const way = await import('./picture-file-look.js').catch(() => null)          // a file in a picture (Issues__Send #280): told by its first 33 bytes, then read, never through img or canvas
    if (way && !want && await way.onOpen(files[0], el, () => mine === round, showGiven)) return
    if (way && !want && await way.mayBe(files[0])) {
        let got = null
        try { got = await way.read(files[0]) } catch (e) { tally('picture.unread'); return mine === round && tell(e.message) }
        if (mine !== round) return
        if (got) { tally('secret.read'); status(el.prog, ''); about1(true); return way.show({ send, got, card: fileCard(() => mine === round) }).catch(e => { if (mine === round) failed(el.prog, e) }) }
    }
    let found
    try { found = await inPicture(files[0]) } catch (e) { tally('picture.unread'); const gone = way && !want && await way.lost(files[0]); if (mine === round && !want) showGiven(); if (gone) return mine === round && tell(gone, 'as-photo'); if (!document.documentElement.dataset.readers && (!navigator.onLine || /module|fetch/i.test(e?.message ?? ''))) return mine === round && tell(NO_CONNECTION, 'picture'); return mine === round && tell(`${unread(e, 'nothing from Send')} Is it the right one? Open it large in your chat, save it, and choose the saved one. If that does not help, ask for it again, as a file or as text.`, 'picture') }
    tally('secret.read')          // read, before any last button: only the step's name (#574)
    if (mine !== round) return
    status(el.prog, ''); el.prog.classList.remove('going')
    if (found.kind === 'file') return fileKey(send.secret.toText(found.sealed), files[0], want)
    if (found.kind === 'part' || found.kind === 'key') return pairHere(found.bytes, files[0], want)
    if ((found.kind === 'card' || found.kind === 'answer') && !want) return swapHere(found)          // here, with no change of page (Dinis, 26 Dec)
    if (found.kind === 'letter') return letterHere(found)          // a letter (#574), here too
    if (want) { clean(); showGiven(files[0]) }
    if (found.kind === 'access-key') return (await import('./access-take.js')).takeAccess({ send, box: el.box, sealed: found.sealed, current: () => mine === round }).catch(e => { if (mine === round) failed(el.prog, e) })
    if (found.kind === 'public-key') return theirKey(found)
    if (found.kind !== 'secret') { const [text, go] = about(found); return ask(el.box, text, [go]) }
    run(send.secret.toText(found.bytes), fromExample ? 'example' : 'picture')
}

/** The next thing to do is the other picture of a pair: one large button for it, and paste and drop still work (the conductor, 26 Dec). */
function waitFor(r) {
    status(el.prog, r.waiting)
    const next = h('button', { type: 'button', class: 'btn', id: 'pair-next' }, `Choose the picture with the ${r.next}`); next.addEventListener('click', () => document.getElementById('open-picture').click())
    el.box.replaceChildren(h('p', {}, next))
}
/** What open-file.js needs for a file in a picture. */
const fileCard = current => ({ send, el, head, current, keep: f => { forget = f }, opened: () => (tally('share.opened', 'file'), nextBack(true)), pressed: true, wait: waitFor })
/** A half of a pair (#522): it waits in this page's memory for the other half. A file key or an access key in two pictures is opened once here to
 *  check that both are of one pair, and goes on as one in one picture. A secret to read is never opened here: it goes to /secret/ with its mark,
 *  and is checked there after opening (security round 174). */
async function pairHere(bytes, file, want) {
    const [P, hold] = await Promise.all([import('../secret/pair.mjs'), import('../secret/pair-hold.mjs')]); let r
    try { r = hold.give(P.which(bytes)) } catch (e) { return status(el.prog, e.message, 'error') }
    if (r.waiting) return waitFor(r)
    if (r.joined.picture) return (await import('./picture-file-look.js')).show({ send, got: r.joined.picture, joined: r.joined, card: fileCard(() => true) }).catch(e => failed(el.prog, e))          // the key picture of a file picture (#522 b)
    const { sealed, inner, mark } = r.joined
    if (!inner) {
        if (!leaveNote(send.secret.toText(sealed), 'picture', undefined, mark)) return status(el.prog, 'Your browser keeps no notes for us, so this page cannot pass the secret on. Open both pictures on the page Open a picture you got (/secret/).', 'error')
        return toSecretPage('This is a secret to read. It opens on the page for secrets, which can talk to nobody. Going there', 'open')          // the halves of a pair are of the open kind
    }
    try { P.checked(await send.secret.open(sealed), mark) } catch (e) { return status(el.prog, e instanceof P.PairError ? e.message : P.SAY.other, 'error') }
    const text = send.secret.toText(sealed)
    if (inner === 'file.') return fileKey(text, file, want, mark)
    return (await import('./access-take.js')).takeAccess({ send, box: el.box, sealed, current: () => true, joined: mark }).catch(e => failed(el.prog, e))          // 'access.': the open kind is taken only so, after rejoin() and checked() (#522 step 5)
}

/** A key card, or the answer to one, swapped on this page. "Write to" goes to the box that sends, with the key in a note of this tab, never in an address. */
async function letterHere(found) {
    const mine = ++round, place = h('div', { id: 'letter-place' }); forget(); about1(true); head('A letter', '')
    el.box.replaceChildren(place); status(el.prog, 'Opening the letter, in this browser…'); el.prog.classList.add('going')
    try { const m = await import('./letter-read.js'); if (mine === round) await m.letterGiven({ send, bytes: found.letter, place }) } catch (e) { if (mine === round) failed(el.prog, e) }
    finally { el.prog.classList.remove('going'); if (mine === round && !el.prog.classList.contains('error')) status(el.prog, '') }
}
/** The picture of a public key alone: somebody asks for a password or a file (/use-cases/ask-for-a-secret/). The page that sends takes the key with it, so nothing is chosen twice (Issues__Send #1324). */
function theirKey(found) {
    forget(); about1(true); head('Somebody sent you their key', '')
    ask(el.box, 'This is the picture of a public key. Did they ask you for something? Only whoever made this key can open what you send with it. Send only if you know who sent you this picture.', [['Send them something', () => { if (leaveNote(found.text, 'to')) location.href = '/send/'; else ask(el.box, ...about(found).map((x, i) => i ? [x] : x)) }], about(found)[1]])
}
async function swapHere(found) {
    const mine = ++round, place = h('div', { id: 'swap-place' }); forget(); about1(true); head(found.kind === 'card' ? 'Somebody sent you their key' : 'They sent you their key', '')
    el.box.replaceChildren(place); status(el.prog, 'Opening their key, in this browser…'); el.prog.classList.add('going')
    const sendTo = text => { if (leaveNote(text, 'to')) location.href = '/send/' }
    try { const m = await import('./swap.js'); if (mine === round) await m[found.kind === 'card' ? 'cardGiven' : 'answerGiven']({ send, bytes: found.card, place, sendTo }) }
    catch (e) { if (mine === round) failed(el.prog, e) } finally { el.prog.classList.remove('going'); if (mine === round && !el.prog.classList.contains('error')) status(el.prog, '') }
}

/** The key of a file, out of one of our pictures (issue 418): file-key.js. want: the address of the link that waits for a key. */
async function fileKey(sealed, file, want, mark = null) {
    const mine = ++round, kept = want ? location.hash : ''
    forget(); about1(true); showGiven(file); newBadges(); status(el.prog, ''); head('Somebody sent you a file', ''); const place = h('div', { id: 'unlock' }); el.box.replaceChildren(place)
    /** The page as it was before this picture, with what was wrong. */
    const back = text => { if (kept) run(kept); else { about1(false); el.box.replaceChildren() } status(el.prog, text, 'error') }
    let person = false; try { person = send.secret.inspect(send.secret.fromText(sealed)).opens === 'person' } catch { /* damaged: readKey says so */ }          // the key of the file was sealed for a person, so a zip may hold their words (#844)
    const { readKey } = await import('./file-key.js'), current = () => mine === round, got = await readKey({ send, box: place, sealed, want, mark }); if (!current()) return
    if (got.wrong) return back(got.wrong)
    if (got.address) { if (want && want !== got.address) history.replaceState(null, '', location.pathname); record = got.record; forPerson = person; return run(`#${got.address}/${got.key}`, 'file', got.as) }
    half = { ...got, file, person }; about1(false); el.form.classList.add('o-half')
    el.box.replaceChildren(h('h2', {}, 'This is the key. Now the link'), h('p', {}, 'This picture opens a file, but only together with its link. The sender gave you the link another way. Paste it here. Or click it, and drop the picture there.')); el.manual.focus()
}

/** from: what is after the # in the address, or the locked text of a secret. noun: what it came from. 'file' and 'own': the address and the key of a file, from a picture, and then it opens at once, or from /keys/. as: the test agent whose key opened the picture. */
async function run(from = location.hash, noun = from === location.hash ? 'link' : 'text', as) {
    const mine = ++round, current = () => mine === round, { fail } = voice(current), now = pressed || before.pressed, was = before
    if (noun === 'link') from = tidy(from)
    const parsed = send.link.parseFragment(from), google = parseGoogleLink(from)          // the API does not know a link to Google
    const auto = noun === 'file', address = google ? google.fileId && `g.${google.fileId}` : parsed.kind === 'transfer' ? parsed.transferId : null, alone = address && !(google ? google.key : parsed.key || parsed.sealedKey)
    pressed = false; before = {}; missing(''); forget(); wanted = null
    if (alone && half) {                                     // the picture was here first
        const { part, key, as, file } = half, { belongs } = await import('../secret/file-card.mjs'), fits = await belongs(address) === part; if (!current()) return
        if (fits) { record = half.record ?? null; forPerson = !!half.person; half = null; showGiven(file); return run(`#${address}/${key}`, 'file', as) }
    }
    half = null; el.form.classList.remove('o-half'); if (alone) wanted = address
    if (noun !== 'picture' && noun !== 'example' && noun !== 'file') showGiven()
    about1(!!google || LINKS.includes(parsed.kind) || (parsed.kind === 'secret' && noun === 'link'))
    el.form.classList.toggle('o-text', noun === 'text')
    el.box.replaceChildren(); newBadges()
    status(el.prog, '')
    const own = async fits => (await import('./open-mine.js')).mine(cfg.ring.list({ kind: send.KEYRING_KINDS.TRANSFER }).find(e => fits(e) && !e.revoked))          // loaded when a file is open
    const card = { send, el, head, current, own, mine: () => own(e => parsed.kind === 'transfer' && e.transferId === parsed.transferId), keep: f => { forget = f }, pressed: was.pressed || auto, focus: was.focus, as, keyPicture: picture, record: noun === 'file' ? record : null, forPerson: noun === 'file' && forPerson }; record = null; forPerson = false
    if (google) return import('./open-google.js').then(m => current() && m.openGoogle({ ...card, pressed: auto, focus: was.pressed || was.focus, link: google,          /* a press before our code was here does not count: the card had not said yet that it is Google that gets a visit */
        broken: () => about1(false), opened: () => { tally('share.opened', 'file'), nextBack(true); openedFile(e => e.fileId === google.fileId, current) } })).catch(cannot)          // its code comes with such a link only: /open/ stays light (tools/budget.json)
    if (parsed.kind === 'empty') { let some = null; try { some = (accountNow()?.storage ?? localStorage).getItem('send.sgit.ai.cards-back') } catch { /* no storage */ } return some && import('./card-answer.js').then(m => current() && el.box.replaceChildren(m.list(s => run(s, 'text'))), () => {}) }          // the cards that came back (#1103)
    if (parsed.kind === 'unknown') return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'This page does not know that link. It may be damaged or incomplete. Copy the whole link again, or ask the sender for it. ', helpLink('full-link')))     // no part of it is shown: it can hold a key
    if (parsed.kind === 'recipient') return el.box.replaceChildren(h('div', { class: 'sg-note' }, h('p', {}, 'This is somebody\'s public key. With it you can send them something that only they can open.'), h('p', {}, h('button', { class: 'btn', type: 'button', id: 'send-to-them', onclick: () => goTo(parsed.to) }, 'Send them something'))))
    if (parsed.kind === 'private-key') {
        history.replaceState(null, '', location.pathname); el.manual.value = ''
        return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'That was a private key. It is only for its owner, and it is not a link to open. We took it out of the address and kept nothing.'))
    }
    if (parsed.kind === 'secret') return secret(parsed.sealed, noun, current).catch(err => { if (current()) { el.box.replaceChildren(); el.form.classList.remove('o-text') } fail(err) })          // a piece of a text: the picture can still be chosen, as it may come next (Issues__Send #211)
    try {
        if (parsed.kind === 'transfer' || parsed.kind === 'friendly') await transfer(parsed, card, auto)
        else if (now) { head('Somebody sent you files', ''); await vault(parsed, current) }
        else {
            head('Somebody sent you files', 'They are encrypted. They open in your browser.')
            const press = button('Open it', () => { press.disabled = true; vault(parsed, current).catch(err => { fail(err); press.disabled = false }) }, '', { id: 'get' })
            el.box.replaceChildren(row(press)); if (was.focus) press.focus()
        }
    } catch (err) { cannot(err) }
    /** The link itself is damaged, so there is nothing to press: the box for a new one comes back. */
    function cannot(err) { if (current() && err.code === 'EDAMAGED') { about1(false); el.box.replaceChildren() } fail(err) }
}

/** A secret: shown at once, because whoever gave the picture wants to read it (Dinis, 24 December 2026). Hide takes it off the screen, and nothing of it is kept. One that needs no key goes on to the page that can talk to nobody. */
async function secret(sealed, source, current) {
    const noun = source === 'example' ? 'picture' : source          // the reader still gets a picture
    const place = h('div', { id: 'unlock' }), { opens, ended } = send.secret.inspect(send.secret.fromText(sealed)), person = opens === 'person'
    if (!person && !ended && leaveNote(sealed, noun, noun === 'picture' && small(given))) {
        history.replaceState(null, '', location.pathname)       // an old link is not in the history either
        return toSecretPage('It opens on our page for secrets, which can talk to nobody. Going there…', opens, source === 'example')
    }
    const it = person && !testAgent(send.secret.inspect(send.secret.fromText(sealed)).to) ? 'message' : 'secret'          // for one person it is a message, whatever it says (#966)
    head(`Somebody sent you a ${it}`, '')
    if (!ended) el.box.replaceChildren(h('h2', { class: 'o-given-only' }, `Somebody sent you a ${it}`), h('p', {}, person ? 'It is encrypted for one person. ' : '', 'Not sure who it is from? Call the person you think sent it, before you open it.'), place)
    let { got, as } = await unlockSecret({ send, box: place, sealed, noun: it, pass: () => location.hash.length < 2 && leaveNote(sealed, 'person', noun === 'picture' && small(given)) }), demo = as && await import('./as-agent.js')          // the two sides of a demo, only for a test agent
    if (!current()) return
    let signedBy = null, back = ''
    if (got.template === 'signed' || got.template === 'signed-card') { const m = await import('./signed.js'), s = await m.unwrap(send, got.text, as, got.template); if (!current()) return; got = { ...got, text: s.text, template: s.template }; signedBy = m.fromLine(h, s, 'Your key opened it, in this browser. ', as); back = await m.under(h, send, s); if (!current()) return }          // signed by its sender (issue 410): signed.js
    if (got.template === 'file') return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'There is the key of a file in this, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.'))
    if (got.template === 'access-key') return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'There is an access key for sending files in this, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.'))
    if (got.template === 'feedback' && got.text.startsWith('feedback.')) return setsUpMessages(got.text, !!as)          // the picture that sets Messages up, for one persona (#963): never shown, it holds a token
    if (/^answers\.\{/.test(got.text)) return el.box.replaceChildren(h('p', { class: 'sg-warn', id: 'for-messages' }, 'This picture is for Messages. Nothing was opened.'), h('p', {}, 'Paste it there: ', h('a', { href: '/feedback/', id: 'to-messages' }, 'Open Messages')))          // it holds the read key of the answers (feedback/answers.mjs): never shown
    tally('secret.opened')
    let text = got.text
    const { lastDay } = await import('../secret/carry.mjs'), until = !got.endsAt ? '' : got.endsAt - Date.now() <= 90000000 ? ` Our page opens it until ${got.endsAt.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}, by the clock of your device.` : ` Our page opens it until ${lastDay(got.endsAt)}, and may open it up to two days longer.`; if (!current()) return          // the day of the picture, as after sending (#749)
    if (['card-answer', 'card-key'].includes(got.template)) { const m = await import('./card-answer.js'); return current() && m.show({ box: el.box, got, sealed, everybody: !!as, until, signed: signedBy, keep: f => { forget = () => { forget = () => {}; showGiven(); f() } }, open: s => run(s, 'text') }) }          // a card with a key in it, or the answer to mine (#1103)
    const vaultKey = await import('../secret/vault-card.mjs').catch(() => null), fields = vaultKey?.vaultKeyIn(got.template, got.text); if (!current()) return
    if (fields) { const ways = person && !as && await import('./vault-ways.mjs').catch(() => null); if (!current()) return; return vaultKeyHere(vaultKey.vaultCard, fields, { person, as, signedBy, back, until, ways }) }          // a vault key (#538 step 4a): its card, in the place of the text
    const shown = h('pre', { id: 'secret-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': `The ${it}` })
    let open = false
    const reveal = button('', () => show(!open), '', { id: 'reveal' }), show = on => { open = on; shown.textContent = on ? text : 'Hidden'; reveal.textContent = on ? 'Hide' : `Show the ${it}`; if (given.width) given.hidden = !on }          // the drawing is the secret too: Hide takes it away with the text
    forget = () => { forget = () => {}; text = ''; shown.textContent = ''; showGiven(); el.box.replaceChildren(h('p', { class: 'sg-note' }, 'Closed. This page kept nothing. What you got still opens it, until its end date.')) }
    show(true)
    const ways = row(reveal, button('Copy', e => copy(text, e.currentTarget), 'secondary', { id: 'copy-secret' }), button('Close it', () => forget(), 'secondary', { id: 'close-secret' }))
    el.box.replaceChildren(h('h2', {}, 'It is open'), signedBy || '', h('p', {}, as ? `The key of ${testAgent(as)} opened it, a test agent. Everybody has that key.` : [person ? signedBy && ['named', 'compared', 'own', 'ours'].includes(signedBy.dataset?.state) ? '' : 'Your key opened it, in this browser. ' : opens === 'open' ? 'It has no passphrase, so anyone else who has it can read it too.' : '']),
        ...(as ? [demo.bothSides(as, [shown, ways], demo.onlyLocked(sealed))] : [shown, ways, back]),
        h('p', { class: 'muted' }, `${signedBy?.dataset?.state === 'ours' ? 'The agent wrote the text in this box.' : 'The sender wrote the text in this box, not us.'}${signedBy && ['named', 'compared', 'own', 'ours'].includes(signedBy.dataset?.state) ? '' : ' We cannot say who the sender is.'} This page keeps nothing.${until}`))
}

/** The picture that sets up Messages, closed for one persona (Issues__Send #963): it goes on to /feedback/ only with a press, as on /secret/, in this tab and so for the persona whose key opened it. /feedback/ asks
 *  again and checks who the reader is. Its text is never on this page. everybody: a test agent opened it, and that key is no secret. */
function setsUpMessages(text, everybody) {
    if (everybody) return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'This picture sets up Messages, but it was made for a test agent, and everybody has that key. We did not take it, and we kept nothing.'))
    const say = h('p', { class: 'sg-note', role: 'status', hidden: true })
    el.box.replaceChildren(h('h2', {}, 'This picture sets up Messages'), h('p', {}, 'Only your key could open it. The next page says who gets what you write, and asks before it keeps anything.'),
        row(button('Go on to Messages', () => { if (leaveNote(text, 'feedback')) location.href = '/feedback/'; else { say.hidden = false; say.textContent = 'This browser keeps no note for the next page, so it cannot go on.' } }, '', { id: 'to-feedback' })), say)
}

/** A vault key that was opened here: its card (../secret/vault-card.mjs), and Close it. For one person: no sentence about others; with the key of a test agent, everybody has it. */
function vaultKeyHere(vaultCard, fields, { person, as, signedBy, back, until, ways }) {
    const card = vaultCard(fields, { anyone: person && !as ? null : 'picture' }), open = ways ? ways.vaultWays({ send, cfg, fields }) : null          // for one person: the vault opens here, or in a new window (#536)
    forget = () => { forget = () => {}; card.forget(); open?.forget(); showGiven(); el.box.replaceChildren(h('p', { class: 'sg-note' }, 'Closed. This page kept nothing. What you got still opens it, until its end date.')) }
    el.box.replaceChildren(h('h2', {}, 'It is open'), signedBy || '', h('p', {}, as ? `The key of ${testAgent(as)} opened it, a test agent. Everybody has that key.` : person && !['named', 'compared', 'own', 'ours'].includes(signedBy?.dataset?.state) ? 'Your key opened it, in this browser. ' : ''), card, open?.node ?? '',
        row(button('Close it', () => forget(), 'secondary', { id: 'close-secret' })), back,
        h('p', { class: 'muted' }, `This page keeps nothing.${until}`))
}

/** What the server says of a link that opens nothing any more, as the code of the error that a download would give. It is asked before anything is offered. */
function over(info) {
    if (info.status === 'deleted') return 'ENOTFOUND'
    const ended = info.is_expired ?? (info.expires_at > 0 && Date.now() > info.expires_at)          // the server's clock, where it tells us
    return ended || info.status === 'exhausted' || (info.max_downloads > 0 && info.download_count >= info.max_downloads) ? 'EGONE' : null
}

/** A file on our server. The server is asked first if the link still opens something: what it says costs no download. */
async function transfer(parsed, card, auto) {
    const { say } = voice(card.current), api = new send.SendTransfers({ endpoint: cfg.endpoint }), friendly = parsed.kind === 'friendly' ? { friendlyToken: parsed.token } : null
    const id = friendly ? await send.friendly.deriveTransferId(parsed.token) : parsed.transferId
    // Who sent it can ask how often it was opened, and that counts as nothing. Nobody else is offered this.
    const often = button('Was it opened?', async () => {
        try { const i = await api.info(id), ended = over(i); if (ended === 'ENOTFOUND') throw { code: ended }; say(`Downloads so far: ${i.download_count ?? '?'}${i.max_downloads ? ` of ${i.max_downloads}` : ''}.`) } catch (e) { voice(card.current).fail(e) }
    }, 'secondary', { id: 'how-often' })
    // A link without its key: how large the file is, and if it is still there. And a file from a picture opens at once, but not when opening uses it up: that waits for a press.
    const alone = !friendly && !parsed.key && !parsed.sealedKey, state = async () => { const i = await api.info(id), ended = over(i); if (ended) throw { code: ended }; const n = i.encrypted_size ?? i.file_size_bytes; return [n && `${bytesLabel(n)}, encrypted.`, i.max_downloads > 0 && `It can be opened ${i.max_downloads - (i.download_count ?? 0) === 1 ? 'one more time' : `${i.max_downloads - (i.download_count ?? 0)} more times`}.`].filter(Boolean).join(' ') || 'It is there, encrypted.' }
    if (auto) card.pressed = await api.info(id).then(i => !(i.max_downloads > 0), () => false)
    if (!card.current()) return
    let locked = null, last = false                        // fetched once, also when the first key was wrong: a link may open only one time
    return openFile({
        ...card, keyPart: parsed.sealedKey || parsed.key, bare: !!friendly, state: alone && state, more: cfg.ring.list().some(e => e.transferId === id) && often, fallback: `${id}.bin`,
        noKey: () => failed(el.prog, { code: 'EKEY' }), gone: e => ['EGONE', 'ENOTFOUND'].includes(e.code),
        async get(key) {
            if (!friendly && !/^[\w-]{43}$/.test(key)) throw { code: 'EKEY' }        // before it costs a download
            let got
            say('Getting it…')
            if (!locked) {
                const info = await api.info(id), ended = over(info)
                if (ended) throw { code: ended }
                last = info.max_downloads > 0 && (info.download_count ?? 0) + 1 >= info.max_downloads
                if (friendly) { got = await api.receive(friendly); got.size = info.encrypted_size } else locked = await api.download(id).catch(e => { throw last && noAnswer(e) ? Object.assign(new Error('The connection broke. This link opens only once, so it may be used up now. Try again, and if it has ended, ask the sender to send it once more.'), { code: 'ESERVER' }) : e })
            }
            say('Opening it in this browser…')
            return { ...got ?? { ...await send.openFile(locked, key), size: locked.length }, last, stored: locked }
        },
        opened: () => { tally('share.opened', 'file'), nextBack(true); openedFile(e => e.transferId === id, card.current) } })
}

async function vault(parsed, current) {
    const { say, fail } = voice(current)
    say('Getting the list…')
    const ends = late(text => { if (current()) say(text) }); let v, files
    try {
        await send.vault.ready()
        const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
        v = parsed.kind === 'read-key' ? await send.vault.openReadOnly(sg, parsed.credential) : await send.vault.openVault(sg, parsed.credential)
        files = await send.vault.listAll(v)
    } finally { ends() }
    tally('share.opened', 'vault')
    if (!current()) return
    say('')
    const already = cfg.ring.list().some(e => e.value === parsed.credential)
    const muted = text => h('span', { class: 'muted' }, text)
    const entry = { kind: v.writable ? send.KEYRING_KINDS.VAULT_KEY : send.KEYRING_KINDS.READ_KEY, label: (v.name || v.vaultId) + (v.writable ? '' : ' (read)'), value: parsed.credential, vaultId: v.vaultId, endpoint: cfg.endpoint }
    const keep = button('Keep in my keys', () => {
        cfg.ring.add(entry)
        keep.replaceWith(muted('Kept.'))
    }, 'secondary', { id: 'keep' })
    const take = f => { const b = button('Save the file', async () => {
        b.disabled = true
        try { saveAs(new Uint8Array(await send.vault.readFile(v, f.folder, f.name)), f.name); openedFile(e => e.vaultId === v.vaultId, current) } catch (err) { fail(ofFile(err, f.size)) }
        b.disabled = false
    }, 'secondary', { 'aria-label': `Save the file: ${f.path}` }); return b }
    const title = head('Somebody sent you files', '')
    el.box.replaceChildren(
        h('h2', {}, v.name || 'A vault', ' ', h('span', { class: `sg-status ${v.writable ? 'sg-status-proposed' : 'sg-status-shipped'}` }, v.writable ? 'vault key: read and write' : 'read key: read only')),
        h('dl', { class: 'kv' }, h('dt', {}, 'Vault'), h('dd', { class: 'mono' }, v.vaultId), h('dt', {}, 'Files'), h('dd', {}, files.length), h('dt', {}, 'Clone it'), h('dd', { class: 'mono' }, `sgit clone ${parsed.credential}`)),
        v.writable ? h('p', { class: 'sg-danger' }, 'This link carries a ', h('strong', {}, 'vault key'), ', which can change the vault. If it reached you by a channel others can read, the owner should rotate it. Share the read key instead.') : '',
        h('ul', { class: 'list', id: 'files' }, files.length ? files.map(f => h('li', {}, h('span', { class: 'mono' }, f.path), ' ', muted(bytesLabel(f.size || 0)), ' ', take(f))) : h('li', { class: 'muted' }, 'No files yet.')),
        row(already ? muted('Already in your keys.') : keep, h('a', { class: 'btn secondary', id: 'in-vaults', href: '/vaults/', onclick: e => {          // #1046, 9: the page of vaults opens this one. By this tab's own storage and never by the address; that page takes it out before anything else. A new tab gets nothing of it, and shows the list
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            try { sessionStorage.setItem('send.sgit.ai.vault-to-open', JSON.stringify(entry)) } catch { /* no storage: the page then shows the list */ } } }, 'Open in Vaults')))
    status(el.prog, `They are open: ${files.length === 1 ? 'one file' : `${files.length} files`}.`, 'ok')
    title.focus({ preventScroll: true })
}
