/* app/open.js, with its comments: website/assets/app/open.js of github.com/SGit-AI/SGit-AI__Website__Send */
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

const early = $('#early'), form = $('#manual-form')
let takeEarly = f => { waiting.push(f); status($('#progress'), 'Got it. It opens as soon as this page is ready…'); $('#progress').classList.add('going') }; const waiting = []
window.sendEarly?.ready(f => takeEarly(f))
const chosenEarly = e => { if (e.target.id === 'open-picture' && e.target.files.length) { takeEarly([...e.target.files]); e.target.value = '' } }; document.addEventListener('change', chosenEarly, true)
const send = await loadApi().catch(e => { early.remove(); status($('#progress'), ''); throw e })
const cfg = settings(send)
const el = { box: $('#open-box'), prog: $('#progress'), manual: $('#manual'), form }
const LINKS = ['transfer', 'friendly', 'read-key', 'vault-key']
const about1 = on => document.documentElement.classList.toggle('o-link', on)
const nextBack = on => { $('#next-back').hidden = !on }
for (const a of document.querySelectorAll('[data-next]')) a.addEventListener('click', () => { tally('next.pressed'); if (/^pt/.test(document.documentElement.lang) && !a.pathname.startsWith('/pt/')) a.href = '/pt' + a.pathname })
const head = (title, words) => { $('#link-title').textContent = title; $('#link-words').textContent = words; $('#link-words').hidden = !words; return $('#link-title') }

const chosen = $('#open-picture')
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
const badgeLine = h('p', { class: 'badge-line', role: 'status' }); el.box.after(badgeLine)
const newBadges = ids => ids?.length ? import('./badge-shelf.js').then(m => m.quietLine(el.box, { line: badgeLine })(ids)) : badgeLine.replaceChildren()
const openedFile = (own, current) => { if (current() && !cfg.ring.list().some(own)) import('./badge-keep.js').then(m => newBadges(m.earn('opened-one'))).catch(() => {}) }
const tidy = text => { const link = text.replace(/^[^]*#/, '#').split(/\s/)[0].replace(/(?:%[0-9a-f]{2}|[^\w-])+$/i, ''); return link === '#g' ? '#g.' : link }
let round = 0
let forget = () => {}
let wanted = null
let forPerson = false
let record = null
let half = null
let pressed = false
let before = { pressed: early.dataset.pressed === 'yes', focus: early.contains(document.activeElement) }; early.remove()
addEventListener('pagehide', () => forget())
const inSight = () => {
    if (!el.prog.classList.contains('error') || !el.prog.offsetHeight) return
    const last = [$('#choose-picture'), el.prog].find(e => e.offsetHeight)
    if (last.getBoundingClientRect().bottom > innerHeight || el.prog.getBoundingClientRect().top < 70) el.prog.scrollIntoView({ block: 'start' })
}
new MutationObserver(() => requestAnimationFrame(inSight)).observe(el.prog, { childList: true })
const voice = current => ({ say: (text, kind) => { if (current()) status(el.prog, text, kind) }, fail: err => { if (current()) failed(el.prog, err) } })

const missing = text => { $('#manual-says').textContent = text; if (text) { el.manual.setAttribute('aria-invalid', 'true'); el.manual.focus() } else el.manual.removeAttribute('aria-invalid') }
el.manual.addEventListener('input', () => missing(''))
el.form.addEventListener('submit', e => {
    e.preventDefault()
    const typed = el.manual.value.trim(), part = typed.includes('#') ? tidy(typed).slice(1) : typed, sealed = lockedText(typed)
    if (sealed) return give(sealed)
    if (!part) return missing(typed ? 'This link has nothing after the #. Paste the whole link.' : 'Paste a link or encrypted text first.')
    if (!typed.includes('#') && /^(https?:|send\.sg)/i.test(typed)) return missing('This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.')
    pressed = true; const before = location.hash; location.hash = '#' + part
    if (location.hash === before) run()
})
window.addEventListener('hashchange', () => run())
const passed = () => takeNote(['person', 'file', 'own', 'look'])
const fromNote = ({ sealed, noun, picture }) => { if (noun === 'look') return import('./photo-in.js').then(m => m.take(sealed)).then(got => got?.file ? takeEarly([got.file]) : status(el.prog, 'The picture did not come over. Choose it here.')).catch(() => {}); const file = picture && fromData(picture); if (noun === 'own') return run('#' + sealed, 'own'); if (noun === 'file') return fileKey(sealed, file); if (!file) return run(sealed, 'link'); showGiven(file); run(sealed, 'picture') }
window.addEventListener('pageshow', e => { const note = e.persisted && passed(); if (note) fromNote(note) })
const note = passed()
if (note && location.hash.length < 2) fromNote(note); else run()

function lockedText(text) {
    const kind = send.link.parseFragment(text).kind
    return ['secret', 'unknown'].includes(kind) && !parseGoogleLink(text) ? send.link.findSecret(text) : null
}
function give(sealed) { el.manual.value = ''; history.replaceState(null, '', location.pathname); run(sealed) }

const fromInput = () => { const files = [...chosen.files]; chosen.value = ''; if (files.length) takeGiven({ files, text: '' }) }
document.removeEventListener('change', chosenEarly, true); takeEarly = f => takeGiven({ files: [...f], text: '' }); if (waiting.length) { $('#progress').classList.remove('going'); waiting.splice(0).forEach(takeEarly) }
for (const ev of ['dragenter', 'pointerdown']) addEventListener(ev, () => { import('./picture-file-look.js').catch(() => {}) }, { once: true, passive: true })
const SECRET_SIGNAL = 'send.sgit.ai/take-the-note'
const NO_CONNECTION = 'There is no connection, and this page has not got what it needs to read a picture yet. The picture is not at fault: open it again once you are online.'
let getting = false
function getReady(asked) {
    if (navigator.connection?.saveData && !asked || document.documentElement.dataset.ready || getting || asked && document.getElementById('secret-frame')) return
    getting = true; document.getElementById('secret-frame')?.remove()
    Promise.all([import('./picture-file-look.js'), import('../secret/kinds/index.mjs'), import('../secret/picture.mjs'), import('../secret/carry.mjs'), import('../secret/pair.mjs'), import('../secret/pair-hold.mjs'), import('../secret/file-picture.mjs'), import('./file-key.js'), import('./viewers.js'), import('./photo-said.js'), import('../secret/photo-read.mjs'), import('../secret/photo-data.mjs')])
        .then(([, K]) => K.allHere()).then(() => { document.documentElement.dataset.readers = '1'; return new Promise(ok => {
            const f = h('iframe', { id: 'secret-frame', src: '/secret/', title: 'Our page for secrets', hidden: '' })
            const until = Date.now() + 60000, look = () => { let page = null; try { page = f.contentDocument } catch { /* an error page */ }
                if (page?.documentElement.dataset.waits) { f.dataset.ready = '1'; ok() } else if (!page?.getElementById('read') || !page.getElementById('broken')?.hidden || Date.now() > until) f.remove(); else setTimeout(look, 100) }
            f.addEventListener('load', look, { once: true })
            document.querySelector('main').append(f); getting = false
        }) }).then(() => { document.documentElement.dataset.ready = 'pictures'; $('#progress').after(h('p', { class: 'muted', id: 'offline-ready' }, "Ready: this page opens a picture with no connection too, unless it is for one person's key.")) }).catch(() => { getting = false })
}
;(window.requestIdleCallback ?? setTimeout)(() => setTimeout(() => getReady(), 3000))
addEventListener('online', () => setTimeout(() => { getting = false; getReady() }, 1000))
async function toSecretPage(words, opens, fromExample) {
    const mine = round, frame = () => document.querySelector('#secret-frame[data-ready]'); let host
    if (navigator.onLine && (!frame() || opens !== 'open')) host = await answers() || frame() || await import('./picture-file-look.js').then(m => m.slowLine({ status, line: el.prog, answers, getReady, over: () => frame() || mine !== round })).catch(() => {})
    if (mine !== round) return
    if (host === true) { status(el.prog, words); if (fromExample) location.replace('/secret/'); else location.href = '/secret/' }
    else if (frame()) inFrame(frame(), fromExample)
    else if (host !== false) status(el.prog, 'Open this picture again once you are online: our page for secrets, which can talk to nobody, has not come yet.', 'error')
}
function inFrame(f, fromExample) {
    f.toggleAttribute('data-auto-example', !!fromExample)
    el.box.replaceChildren(); status(el.prog, ''); given.hidden = true; given.width = given.height = 0; f.hidden = false; f.classList.add('shown'); f.contentWindow.postMessage(SECRET_SIGNAL, location.origin); f.scrollIntoView({ block: 'start' }); f.focus({ preventScroll: true })
}
function answers(within = 2000) { return new Promise(ok => { const i = new Image(); setTimeout(ok, within, false); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = `/assets/icon.svg?${Date.now()}` }) }
chosen.addEventListener('change', fromInput)
const field = e => !!e.target.closest?.('input:not([type=file]), textarea')
document.addEventListener('dragover', e => { if (mayHold(e.dataTransfer, field(e))) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.body.classList.add('o-dropping') } })
for (const over of ['dragleave', 'drop']) document.addEventListener(over, () => document.body.classList.remove('o-dropping'))
document.addEventListener('drop', e => { if (mayHold(e.dataTransfer, field(e)) && !(e.dataTransfer.files.length && e.target.closest('input[type=file]'))) { e.preventDefault(); takeGiven(inside(e.dataTransfer)) } })
async function takeGiven(got) { const files = await filesIn(got), sealed = got.sealed || lockedText(got.text); if (files.length) picture(files); else if (sealed) give(sealed); else if (got.text.trim().startsWith(`${location.origin}/open/#`)) { el.manual.value = got.text.trim(); form.requestSubmit() } else status(el.prog, got.address ? ADDRESS_SAYS : 'There was no picture in that. Save the picture or take a screenshot of it, and choose that.', 'error') }
document.addEventListener('paste', e => {
    const got = inside(e.clipboardData)
    if (got.files.length || (!field(e) || !got.text) && (got.images.length || got.sealed) || !field(e) && (got.text || got.address)) { e.preventDefault(); takeGiven(got) }
})


const pastePicture = $('#paste-picture')
if (navigator.clipboard?.read) pastePicture.hidden = false
pastePicture.addEventListener('click', () => { const mine = ++round; import('./clip.js').then(m => m.paste({ current: () => mine === round, files: picture, sealed: give, link: to => { el.manual.value = to; form.requestSubmit() }, say: text => status(el.prog, text, 'error') })).catch(() => status(el.prog, 'That did not load. Press again.', 'error')) })

if (chosen.files.length) fromInput()
else if (/^\?ex/.test(location.search)) { const mine = round; import('./example.js').then(m => m.example({ send, endpoint: cfg.endpoint, line: el.prog, open: f => mine === round && picture(f, { fromExample: true }) })) }
else if (form.dataset.pressed) { status(el.prog, ''); form.requestSubmit() }
delete form.dataset.pressed

async function picture(files, { fromExample = false } = {}) {
    const want = wanted, tell = (text, help) => { el.prog.classList.remove('going'); status(el.prog, text, 'error'); if (help) el.prog.append(' ', helpLink(help)) }
    let mine = round
    const clean = () => { mine = ++round; missing(''); forget(); about1(false); nextBack(false); showGiven(); el.box.replaceChildren(); newBadges(); el.manual.value = ''; history.replaceState(null, '', location.pathname) }
    if (!want) clean()
    if (files.length === 2) { await picture([files[0]]); return picture([files[1]]) }
    if (files.length > 1) return tell('That was more than one file. Choose the one picture that was sent to you.')
    if (!isPicture(files[0])) { const t = files[0].size < 1e5 && lockedText(await files[0].text()); return t ? give(t) : tell('There is no message from Send in this file. Choose the picture, or the encrypted .txt file, that you got.') }
    status(el.prog, 'Reading the picture, in this browser…'); el.prog.classList.add('going'); if (!want) showGiven(files[0])
    await new Promise(ok => setTimeout(ok, 30))
    const way = await import('./picture-file-look.js').catch(() => null)
    if (way && !want && await way.onOpen(files[0], el, () => mine === round, showGiven)) return
    if (way && !want && await way.mayBe(files[0])) {
        let got = null
        try { got = await way.read(files[0]) } catch (e) { tally('picture.unread'); return mine === round && tell(e.message) }
        if (mine !== round) return
        if (got) { tally('secret.read'); status(el.prog, ''); about1(true); return way.show({ send, got, card: fileCard(() => mine === round) }).catch(e => { if (mine === round) failed(el.prog, e) }) }
    }
    let found
    try { found = await inPicture(files[0]) } catch (e) { tally('picture.unread'); const gone = way && !want && await way.lost(files[0]); if (mine === round && !want) showGiven(); if (gone) return mine === round && tell(gone, 'as-photo'); if (!document.documentElement.dataset.readers && (!navigator.onLine || /module|fetch/i.test(e?.message ?? ''))) return mine === round && tell(NO_CONNECTION, 'picture'); return mine === round && tell(`${unread(e, 'nothing from Send')} Is it the right one? Open it large in your chat, save it, and choose the saved one. If that does not help, ask for it again, as a file or as text.`, 'picture') }
    tally('secret.read')
    if (mine !== round) return
    status(el.prog, ''); el.prog.classList.remove('going')
    if (found.kind === 'file') return fileKey(send.secret.toText(found.sealed), files[0], want)
    if (found.kind === 'part' || found.kind === 'key') return pairHere(found.bytes, files[0], want)
    if ((found.kind === 'card' || found.kind === 'answer') && !want) return swapHere(found)
    if (found.kind === 'letter') return letterHere(found)
    if (want) { clean(); showGiven(files[0]) }
    if (found.kind === 'access-key') return (await import('./access-take.js')).takeAccess({ send, box: el.box, sealed: found.sealed, current: () => mine === round }).catch(e => { if (mine === round) failed(el.prog, e) })
    if (found.kind === 'public-key') return theirKey(found)
    if (found.kind !== 'secret') { const [text, go] = about(found); return ask(el.box, text, [go]) }
    run(send.secret.toText(found.bytes), fromExample ? 'example' : 'picture')
}

function waitFor(r) {
    status(el.prog, r.waiting)
    const next = h('button', { type: 'button', class: 'btn', id: 'pair-next' }, `Choose the picture with the ${r.next}`); next.addEventListener('click', () => document.getElementById('open-picture').click())
    el.box.replaceChildren(h('p', {}, next))
}
const fileCard = current => ({ send, el, head, current, keep: f => { forget = f }, opened: () => (tally('share.opened', 'file'), nextBack(true)), pressed: true, wait: waitFor })
async function pairHere(bytes, file, want) {
    const [P, hold] = await Promise.all([import('../secret/pair.mjs'), import('../secret/pair-hold.mjs')]); let r
    try { r = hold.give(P.which(bytes)) } catch (e) { return status(el.prog, e.message, 'error') }
    if (r.waiting) return waitFor(r)
    if (r.joined.picture) return (await import('./picture-file-look.js')).show({ send, got: r.joined.picture, joined: r.joined, card: fileCard(() => true) }).catch(e => failed(el.prog, e))
    const { sealed, inner, mark } = r.joined
    if (!inner) {
        if (!leaveNote(send.secret.toText(sealed), 'picture', undefined, mark)) return status(el.prog, 'Your browser keeps no notes for us, so this page cannot pass the secret on. Open both pictures on the page Open a picture you got (/secret/).', 'error')
        return toSecretPage('This is a secret to read. It opens on the page for secrets, which can talk to nobody. Going there', 'open')
    }
    try { P.checked(await send.secret.open(sealed), mark) } catch (e) { return status(el.prog, e instanceof P.PairError ? e.message : P.SAY.other, 'error') }
    const text = send.secret.toText(sealed)
    if (inner === 'file.') return fileKey(text, file, want, mark)
    return (await import('./access-take.js')).takeAccess({ send, box: el.box, sealed, current: () => true, joined: mark }).catch(e => failed(el.prog, e))
}

async function letterHere(found) {
    const mine = ++round, place = h('div', { id: 'letter-place' }); forget(); about1(true); head('A letter', '')
    el.box.replaceChildren(place); status(el.prog, 'Opening the letter, in this browser…'); el.prog.classList.add('going')
    try { const m = await import('./letter-read.js'); if (mine === round) await m.letterGiven({ send, bytes: found.letter, place }) } catch (e) { if (mine === round) failed(el.prog, e) }
    finally { el.prog.classList.remove('going'); if (mine === round && !el.prog.classList.contains('error')) status(el.prog, '') }
}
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

async function fileKey(sealed, file, want, mark = null) {
    const mine = ++round, kept = want ? location.hash : ''
    forget(); about1(true); showGiven(file); newBadges(); status(el.prog, ''); head('Somebody sent you a file', ''); const place = h('div', { id: 'unlock' }); el.box.replaceChildren(place)
    const back = text => { if (kept) run(kept); else { about1(false); el.box.replaceChildren() } status(el.prog, text, 'error') }
    let person = false; try { person = send.secret.inspect(send.secret.fromText(sealed)).opens === 'person' } catch { /* damaged: readKey says so */ }
    const { readKey } = await import('./file-key.js'), current = () => mine === round, got = await readKey({ send, box: place, sealed, want, mark }); if (!current()) return
    if (got.wrong) return back(got.wrong)
    if (got.address) { if (want && want !== got.address) history.replaceState(null, '', location.pathname); record = got.record; forPerson = person; return run(`#${got.address}/${got.key}`, 'file', got.as) }
    half = { ...got, file, person }; about1(false); el.form.classList.add('o-half')
    el.box.replaceChildren(h('h2', {}, 'This is the key. Now the link'), h('p', {}, 'This picture opens a file, but only together with its link. The sender gave you the link another way. Paste it here. Or click it, and drop the picture there.')); el.manual.focus()
}

async function run(from = location.hash, noun = from === location.hash ? 'link' : 'text', as) {
    const mine = ++round, current = () => mine === round, { fail } = voice(current), now = pressed || before.pressed, was = before
    if (noun === 'link') from = tidy(from)
    const parsed = send.link.parseFragment(from), google = parseGoogleLink(from)
    const auto = noun === 'file', address = google ? google.fileId && `g.${google.fileId}` : parsed.kind === 'transfer' ? parsed.transferId : null, alone = address && !(google ? google.key : parsed.key || parsed.sealedKey)
    pressed = false; before = {}; missing(''); forget(); wanted = null
    if (alone && half) {
        const { part, key, as, file } = half, { belongs } = await import('../secret/file-card.mjs'), fits = await belongs(address) === part; if (!current()) return
        if (fits) { record = half.record ?? null; forPerson = !!half.person; half = null; showGiven(file); return run(`#${address}/${key}`, 'file', as) }
    }
    half = null; el.form.classList.remove('o-half'); if (alone) wanted = address
    if (noun !== 'picture' && noun !== 'example' && noun !== 'file') showGiven()
    about1(!!google || LINKS.includes(parsed.kind) || (parsed.kind === 'secret' && noun === 'link'))
    el.form.classList.toggle('o-text', noun === 'text')
    el.box.replaceChildren(); newBadges()
    status(el.prog, '')
    const own = async fits => (await import('./open-mine.js')).mine(cfg.ring.list({ kind: send.KEYRING_KINDS.TRANSFER }).find(e => fits(e) && !e.revoked))
    const card = { send, el, head, current, own, mine: () => own(e => parsed.kind === 'transfer' && e.transferId === parsed.transferId), keep: f => { forget = f }, pressed: was.pressed || auto, focus: was.focus, as, keyPicture: picture, record: noun === 'file' ? record : null, forPerson: noun === 'file' && forPerson }; record = null; forPerson = false
    if (google) return import('./open-google.js').then(m => current() && m.openGoogle({ ...card, pressed: auto, focus: was.pressed || was.focus, link: google,          /* a press before our code was here does not count: the card had not said yet that it is Google that gets a visit */
        broken: () => about1(false), opened: () => { tally('share.opened', 'file'), nextBack(true); openedFile(e => e.fileId === google.fileId, current) } })).catch(cannot)
    if (parsed.kind === 'empty') { let some = null; try { some = (accountNow()?.storage ?? localStorage).getItem('send.sgit.ai.cards-back') } catch { /* no storage */ } return some && import('./card-answer.js').then(m => current() && el.box.replaceChildren(m.list(s => run(s, 'text'))), () => {}) }
    if (parsed.kind === 'unknown') return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'This page does not know that link. It may be damaged or incomplete. Copy the whole link again, or ask the sender for it. ', helpLink('full-link')))
    if (parsed.kind === 'recipient') return el.box.replaceChildren(h('div', { class: 'sg-note' }, h('p', {}, 'This is somebody\'s public key. With it you can send them something that only they can open.'), h('p', {}, h('button', { class: 'btn', type: 'button', id: 'send-to-them', onclick: () => goTo(parsed.to) }, 'Send them something'))))
    if (parsed.kind === 'private-key') {
        history.replaceState(null, '', location.pathname); el.manual.value = ''
        return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'That was a private key. It is only for its owner, and it is not a link to open. We took it out of the address and kept nothing.'))
    }
    if (parsed.kind === 'secret') return secret(parsed.sealed, noun, current).catch(err => { if (current()) { el.box.replaceChildren(); el.form.classList.remove('o-text') } fail(err) })
    try {
        if (parsed.kind === 'transfer' || parsed.kind === 'friendly') await transfer(parsed, card, auto)
        else if (now) { head('Somebody sent you files', ''); await vault(parsed, current) }
        else {
            head('Somebody sent you files', 'They are encrypted. They open in your browser.')
            const press = button('Open it', () => { press.disabled = true; vault(parsed, current).catch(err => { fail(err); press.disabled = false }) }, '', { id: 'get' })
            el.box.replaceChildren(row(press)); if (was.focus) press.focus()
        }
    } catch (err) { cannot(err) }
    function cannot(err) { if (current() && err.code === 'EDAMAGED') { about1(false); el.box.replaceChildren() } fail(err) }
}

async function secret(sealed, source, current) {
    const noun = source === 'example' ? 'picture' : source
    const place = h('div', { id: 'unlock' }), { opens, ended } = send.secret.inspect(send.secret.fromText(sealed)), person = opens === 'person'
    if (!person && !ended && leaveNote(sealed, noun, noun === 'picture' && small(given))) {
        history.replaceState(null, '', location.pathname)
        return toSecretPage('It opens on our page for secrets, which can talk to nobody. Going there…', opens, source === 'example')
    }
    const it = person && !testAgent(send.secret.inspect(send.secret.fromText(sealed)).to) ? 'message' : 'secret'
    head(`Somebody sent you a ${it}`, '')
    if (!ended) el.box.replaceChildren(h('h2', { class: 'o-given-only' }, `Somebody sent you a ${it}`), h('p', {}, person ? 'It is encrypted for one person. ' : '', 'Not sure who it is from? Call the person you think sent it, before you open it.'), place)
    let { got, as } = await unlockSecret({ send, box: place, sealed, noun: it, pass: () => location.hash.length < 2 && leaveNote(sealed, 'person', noun === 'picture' && small(given)) }), demo = as && await import('./as-agent.js')
    if (!current()) return
    let signedBy = null, back = ''
    if (got.template === 'signed' || got.template === 'signed-card') { const m = await import('./signed.js'), s = await m.unwrap(send, got.text, as, got.template); if (!current()) return; got = { ...got, text: s.text, template: s.template }; signedBy = m.fromLine(h, s, 'Your key opened it, in this browser. ', as); back = await m.under(h, send, s); if (!current()) return }
    if (got.template === 'file') return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'There is the key of a file in this, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.'))
    if (got.template === 'access-key') return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'There is an access key for sending files in this, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.'))
    if (got.template === 'feedback' && got.text.startsWith('feedback.')) return setsUpMessages(got.text, !!as)
    if (/^answers\.\{/.test(got.text)) return el.box.replaceChildren(h('p', { class: 'sg-warn', id: 'for-messages' }, 'This picture is for Messages. Nothing was opened.'), h('p', {}, 'Paste it there: ', h('a', { href: '/feedback/', id: 'to-messages' }, 'Open Messages')))
    tally('secret.opened')
    let text = got.text
    const { lastDay } = await import('../secret/carry.mjs'), until = !got.endsAt ? '' : got.endsAt - Date.now() <= 90000000 ? ` Our page opens it until ${got.endsAt.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}, by the clock of your device.` : ` Our page opens it until ${lastDay(got.endsAt)}, and may open it up to two days longer.`; if (!current()) return          // the day of the picture, as after sending (#749)
    if (['card-answer', 'card-key'].includes(got.template)) { const m = await import('./card-answer.js'); return current() && m.show({ box: el.box, got, sealed, everybody: !!as, until, signed: signedBy, keep: f => { forget = () => { forget = () => {}; showGiven(); f() } }, open: s => run(s, 'text') }) }
    const vaultKey = await import('../secret/vault-card.mjs').catch(() => null), fields = vaultKey?.vaultKeyIn(got.template, got.text); if (!current()) return
    if (fields) { const ways = person && !as && await import('./vault-ways.mjs').catch(() => null); if (!current()) return; return vaultKeyHere(vaultKey.vaultCard, fields, { person, as, signedBy, back, until, ways }) }
    const shown = h('pre', { id: 'secret-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': `The ${it}` })
    let open = false
    const reveal = button('', () => show(!open), '', { id: 'reveal' }), show = on => { open = on; shown.textContent = on ? text : 'Hidden'; reveal.textContent = on ? 'Hide' : `Show the ${it}`; if (given.width) given.hidden = !on }
    forget = () => { forget = () => {}; text = ''; shown.textContent = ''; showGiven(); el.box.replaceChildren(h('p', { class: 'sg-note' }, 'Closed. This page kept nothing. What you got still opens it, until its end date.')) }
    show(true)
    const ways = row(reveal, button('Copy', e => copy(text, e.currentTarget), 'secondary', { id: 'copy-secret' }), button('Close it', () => forget(), 'secondary', { id: 'close-secret' }))
    el.box.replaceChildren(h('h2', {}, 'It is open'), signedBy || '', h('p', {}, as ? `The key of ${testAgent(as)} opened it, a test agent. Everybody has that key.` : [person ? signedBy && ['named', 'compared', 'own', 'ours'].includes(signedBy.dataset?.state) ? '' : 'Your key opened it, in this browser. ' : opens === 'open' ? 'It has no passphrase, so anyone else who has it can read it too.' : '']),
        ...(as ? [demo.bothSides(as, [shown, ways], demo.onlyLocked(sealed))] : [shown, ways, back]),
        h('p', { class: 'muted' }, `${signedBy?.dataset?.state === 'ours' ? 'The agent wrote the text in this box.' : 'The sender wrote the text in this box, not us.'}${signedBy && ['named', 'compared', 'own', 'ours'].includes(signedBy.dataset?.state) ? '' : ' We cannot say who the sender is.'} This page keeps nothing.${until}`))
}

function setsUpMessages(text, everybody) {
    if (everybody) return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'This picture sets up Messages, but it was made for a test agent, and everybody has that key. We did not take it, and we kept nothing.'))
    const say = h('p', { class: 'sg-note', role: 'status', hidden: true })
    el.box.replaceChildren(h('h2', {}, 'This picture sets up Messages'), h('p', {}, 'Only your key could open it. The next page says who gets what you write, and asks before it keeps anything.'),
        row(button('Go on to Messages', () => { if (leaveNote(text, 'feedback')) location.href = '/feedback/'; else { say.hidden = false; say.textContent = 'This browser keeps no note for the next page, so it cannot go on.' } }, '', { id: 'to-feedback' })), say)
}

function vaultKeyHere(vaultCard, fields, { person, as, signedBy, back, until, ways }) {
    const card = vaultCard(fields, { anyone: person && !as ? null : 'picture' }), open = ways ? ways.vaultWays({ send, cfg, fields }) : null
    forget = () => { forget = () => {}; card.forget(); open?.forget(); showGiven(); el.box.replaceChildren(h('p', { class: 'sg-note' }, 'Closed. This page kept nothing. What you got still opens it, until its end date.')) }
    el.box.replaceChildren(h('h2', {}, 'It is open'), signedBy || '', h('p', {}, as ? `The key of ${testAgent(as)} opened it, a test agent. Everybody has that key.` : person && !['named', 'compared', 'own', 'ours'].includes(signedBy?.dataset?.state) ? 'Your key opened it, in this browser. ' : ''), card, open?.node ?? '',
        row(button('Close it', () => forget(), 'secondary', { id: 'close-secret' })), back,
        h('p', { class: 'muted' }, `This page keeps nothing.${until}`))
}

function over(info) {
    if (info.status === 'deleted') return 'ENOTFOUND'
    const ended = info.is_expired ?? (info.expires_at > 0 && Date.now() > info.expires_at)
    return ended || info.status === 'exhausted' || (info.max_downloads > 0 && info.download_count >= info.max_downloads) ? 'EGONE' : null
}

async function transfer(parsed, card, auto) {
    const { say } = voice(card.current), api = new send.SendTransfers({ endpoint: cfg.endpoint }), friendly = parsed.kind === 'friendly' ? { friendlyToken: parsed.token } : null
    const id = friendly ? await send.friendly.deriveTransferId(parsed.token) : parsed.transferId
    const often = button('Was it opened?', async () => {
        try { const i = await api.info(id), ended = over(i); if (ended === 'ENOTFOUND') throw { code: ended }; say(`Downloads so far: ${i.download_count ?? '?'}${i.max_downloads ? ` of ${i.max_downloads}` : ''}.`) } catch (e) { voice(card.current).fail(e) }
    }, 'secondary', { id: 'how-often' })
    const alone = !friendly && !parsed.key && !parsed.sealedKey, state = async () => { const i = await api.info(id), ended = over(i); if (ended) throw { code: ended }; const n = i.encrypted_size ?? i.file_size_bytes; return [n && `${bytesLabel(n)}, encrypted.`, i.max_downloads > 0 && `It can be opened ${i.max_downloads - (i.download_count ?? 0) === 1 ? 'one more time' : `${i.max_downloads - (i.download_count ?? 0)} more times`}.`].filter(Boolean).join(' ') || 'It is there, encrypted.' }
    if (auto) card.pressed = await api.info(id).then(i => !(i.max_downloads > 0), () => false)
    if (!card.current()) return
    let locked = null, last = false
    return openFile({
        ...card, keyPart: parsed.sealedKey || parsed.key, bare: !!friendly, state: alone && state, more: cfg.ring.list().some(e => e.transferId === id) && often, fallback: `${id}.bin`,
        noKey: () => failed(el.prog, { code: 'EKEY' }), gone: e => ['EGONE', 'ENOTFOUND'].includes(e.code),
        async get(key) {
            if (!friendly && !/^[\w-]{43}$/.test(key)) throw { code: 'EKEY' }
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
        row(already ? muted('Already in your keys.') : keep, h('a', { class: 'btn secondary', id: 'in-vaults', href: '/vaults/', onclick: e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            try { sessionStorage.setItem('send.sgit.ai.vault-to-open', JSON.stringify(entry)) } catch { /* no storage: the page then shows the list */ } } }, 'Open in Vaults')))
    status(el.prog, `They are open: ${files.length === 1 ? 'one file' : `${files.length} files`}.`, 'ok')
    title.focus({ preventScroll: true })
}
