/* home.js: the home page. The box at the top is the product itself (send.js, issue 385); this script opens nothing and sends nothing. A picture that is dropped, pasted or chosen here is looked
 * at in this browser, see picture.js. Any other file is not read: the person is told where to give it instead, and why.
 * It also draws the six example cards, with the code that draws the real ones, when they come near the screen. */
import { isPicture, look, ask, about, passOn } from './picture.js'
import { entriesIn } from './ui.js'
import { count as tally } from '../obs/count.js'
for (const a of document.querySelectorAll('[data-next]')) a.addEventListener('click', () => tally('next.pressed'))          // the one next step where the page ends, as on /open/ (#749): only that it was pressed
import { takeNote } from '../secret/pass-on.mjs'      // a note for another page that nobody took, and that is stale now, goes

const byId = (...ids) => ids.map(x => document.getElementById(x)).find(Boolean)        // the home page has the box that sends, so its own are got-*; the designs keep the old ids
const box = byId('got-picture', 'picture'), input = byId('got-file', 'file'), choose = byId('choose')
const sendInput = document.querySelector('#send-form #file')      // the box that sends, at the top of the page (issue 385)
/** The box that sends is loaded at the first touch, or when the browser has nothing else to do, so that the first screen is as light as
 *  before. What was dropped, chosen, pasted or typed before that stays in the box, and send.js takes it when it starts (issue 385). */
let sendBox = null
let boxReady = false
const load = () => sendInput ? (sendBox ??= import('./send.js').then(m => { boxReady = true; if (!photo) import('./photo-in.js').then(p => p.sweep()).catch(() => {}); return m }, () => { sendBox = null })) : null          // the sweep: a photo left on the way, when a tab was closed, goes after the page works
for (const ev of ['pointerdown', 'focusin', 'dragenter', 'keydown', 'paste']) addEventListener(ev, load, { capture: true, passive: true, once: true })
document.getElementById('paste-button')?.addEventListener('click', e => { if (!boxReady) load().then(m => m && e.target.click()) })          // a press before the code is there goes on when it is
sendInput?.addEventListener('change', () => { const says = document.getElementById('paste-says'); if (boxReady || !says) return; says.textContent = 'One moment. It goes on as soon as this page is ready.'; load()?.then(() => { says.textContent = '' }) })          // a file before the box's code (#541)
const later = () => setTimeout(() => window.requestIdleCallback ? requestIdleCallback(load, { timeout: 3000 }) : load(), 1000)      // about a second after the load, when the browser is idle
const photo = sendInput && /"noun":"photo"/.test(sessionStorage.getItem('send.sgit.ai.pass-on')) && takeNote(['photo']); if (photo) import('./photo-in.js').then(async m => { const f = await m.take(photo.sealed); if (f?.own) sendInput.dataset.kept = f.file.size; if (f) { m.choose(f.how); toBox([f.file]) } })          // a photo from /tools/photo-data/ (#451), or what another tool made (#415): the box shows it, and nothing is sent. A note for another page stays
if (!navigator.connection?.saveData) { if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true }) }      // whoever saves data gets it at the first touch only
/** The title says which journey this is, and the hero makes room for it. */
document.addEventListener('send-stage', e => {
    const k = e.detail; document.documentElement.dataset.stage = k
    for (const x of document.querySelectorAll('.h-hero__w [data-start]')) x.textContent = x.dataset[k] || x.dataset.start
    // the box stands below the examples since #496: what opens in it, or is asked in it, is brought in sight, wherever on the page it was given
    const top = document.getElementById('start')?.getBoundingClientRect().top; if (k !== 'start' && (top < 0 || top > innerHeight * .6)) document.getElementById('start').scrollIntoView({ block: 'start' })
    place()
})
/** For a secret, the picture that is sent stands where the example cards were on a wide screen, and under the field on a phone. It is the real one, all the time: send.js makes it (issue 406). */
const hand = document.querySelector('.h-hand'), wide = matchMedia('(min-width: 900px)'), handSays = hand?.getAttribute('aria-label')
function place() {
    const live = document.getElementById('live'), field = document.getElementById('a-secret'); if (!live || !field || !hand) return
    const beside = wide.matches && document.documentElement.dataset.stage === 'secret'
    if (beside) hand.append(live); else (document.documentElement.dataset.stage === 'secret' && document.getElementById('progress') || field).after(live)          // below the buttons, so that they are in sight (#1324)
    if (beside) { hand.removeAttribute('role'); hand.removeAttribute('aria-label') } else { hand.setAttribute('role', 'img'); hand.setAttribute('aria-label', handSays) }          // an image has nothing inside it for a screen reader
}
wide.addEventListener('change', place)
document.addEventListener('send-result', () => { document.documentElement.dataset.stage = 'done'; place() })
const TO_SEND = ['Go to the page that sends files', () => { location.href = '/send/' }]
const another = ['Choose another picture', () => input.click()]

let latest = 0   // a slow look at an earlier picture says nothing once something else was given
async function take(files) {
    const mine = ++latest
    input.value = ''
    if (files.length !== 1 || !isPicture(files[0])) {
        const [it, there] = files.length === 1 ? ['this file', 'it'] : ['these files', 'them']
        return say(`Do you want to send ${it}? This page only looks at pictures, so it did not keep ${there}, and nothing was sent. Go to the page that sends files, and choose ${there} there.`, [TO_SEND])
    }
    say('Looking at the picture, in this browser…', [])
    await new Promise(ok => setTimeout(ok, 30))          // so that the line above is on the screen
    if (sendInput && await import('./picture-file-look.js').then(m => m.mayBe(files[0]), () => false)) { if (mine === latest) { say('', []); toBox(files) } return }          // a file in a picture opens in the box at the top (Issues__Send #280)
    const found = await look(files[0])
    if (mine !== latest) return
    if (sendInput && ['card', 'answer', 'letter'].includes(found.kind)) { say('', []); return toBox(files) }          // a key card is answered in the box at the top (#541), and a letter opens there (#574): counted there
    tally(found.ours ? 'secret.read' : 'picture.unread')          // only the step's name (#574)
    if (found.kind === 'secret' && await passOn(found.bytes, files[0]) || found.kind === 'file' && await passOn(found.sealed, files[0], 'file')) return
    if (found.ours) { const [text, go] = about(found); say(text, [go, another]) }
    else if (await import('./picture-file-look.js').then(m => m.lost(files[0])).catch(() => '').then(text => text && (mine === latest && say(text, [another]), true))) return
    else say(`${found.text} Do you want to send it as a file? This page did not keep it, and nothing was sent. Go to the page that sends files, and choose it there.`, [TO_SEND, another])
}
function say(text, actions) {
    ask(box, text, actions)
    box.scrollIntoView({ block: 'nearest' })
}

/** Whoever has an access key in this browser needs no invitation. Only the kind of each entry is read. */
try { if (JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.some(x => x.kind === 'send-access-token')) document.querySelectorAll('.h-no-key').forEach(x => { x.hidden = true }) } catch { /* no keyring */ }

choose.hidden = false
const pasteGot = byId('paste-got')          // only where the page can read what was copied, and only with the press (issue 448)
if (pasteGot && navigator.clipboard?.read) { pasteGot.hidden = false; byId('got-how').textContent = 'Copy it in the chat, and paste it here' }
pasteGot?.addEventListener('click', () => { const mine = ++latest; import('./clip.js').then(m => m.paste({ current: () => mine === latest, files: take, sealed: passOn, link: to => { location.href = to }, say: text => say(text, [another]) })) })
choose.addEventListener('click', () => input.click())
input.addEventListener('change', () => { if (input.files.length) take([...input.files]) })

// anywhere on the page, so that a drop beside the box does not open the file in place of the page
const mark = on => document.documentElement.classList.toggle('h-dropping', on)
const withFiles = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files')
/** A picture from another window may come as HTML or as our encrypted text, with no file (../secret/given.mjs). That code comes with the first drag. */
let inside = null; const inField = e => !!e.target.closest?.('input:not([type=file]), textarea'), holds = e => withFiles(e) || !!inside?.mayHold(e.dataTransfer, inField(e))
for (const ev of ['dragenter', 'paste']) addEventListener(ev, () => { import('../secret/given.mjs').then(m => { inside = m }, () => {}) }, { capture: true, passive: true, once: true })
let ownDrag = false; const ownCard = e => !!e.target.closest?.('#live-card, #file-card'); document.addEventListener('dragstart', e => { if (ownCard(e)) ownDrag = !e.defaultPrevented }); document.addEventListener('dragend', e => { if (ownCard(e)) ownDrag = false })          // the picture of this page is for another one
document.addEventListener('dragover', e => { if (!ownDrag && holds(e)) { e.preventDefault(); mark(true) } })
async function takeInside(got, at) { const [file] = await inside.filesIn({ ...got, files: [] }); if (file) got.images.some(inside.ofOurs) ? take([file]) : given([file], at); else if (got.sealed) passOn(got.sealed); else say(inside.ADDRESS_SAYS, [another]) }
document.addEventListener('dragleave', e => { if (!e.relatedTarget) mark(false) })
/** A file dropped or pasted anywhere on the page goes into the box that sends, on its first tab. Only the "Choose a picture" below looks at a picture that was sent to you. */
function toBox(files) {
    document.querySelector('#send-form input[name=what][value=file]').click()
    const d = new DataTransfer(); for (const f of files) d.items.add(f)
    sendInput.files = d.files; sendInput.dispatchEvent(new Event('change', { bubbles: true }))
    document.getElementById('start').scrollIntoView({ block: 'nearest' })
}
const given = (files, at) => sendInput && !at?.closest?.('#got') ? toBox(files) : take(files)
document.addEventListener('drop', e => {
    mark(false); if (ownDrag) return e.preventDefault()
    const files = [...e.dataTransfer?.files ?? []], got = inside?.given(e.dataTransfer)
    if (files.length === 1 && inside?.toExample(files[0].name)) return e.preventDefault()
    if (!files.some(f => f.size) && got && (got.images.length || got.sealed || got.address)) { e.preventDefault(); return takeInside(got, e.target) }          // no file that can be read, and the picture is in the rest
    if (boxReady && e.target.closest?.('#send-form .drop')) return              // the box takes it itself
    const entries = entriesIn(e.dataTransfer)
    if (sendInput && entries.some(x => x?.isDirectory)) { e.preventDefault(); load().then(m => m?.given(files, entries)); return document.getElementById('start').scrollIntoView({ block: 'nearest' }) }          // what is in a folder is not in `files`
    if (withFiles(e)) { e.preventDefault(); if (files.length) given(files, e.target) }
})
document.addEventListener('paste', e => {
    const got = [...(e.clipboardData ? e.clipboardData.files : [])]
    if (got.length && !e.defaultPrevented) { e.preventDefault(); given(got) }      // the box may have taken it already
    const text = e.clipboardData?.getData('text/plain') || '', html = e.clipboardData?.getData('text/html') || ''
    if (!got.length && !e.defaultPrevented && /<img\b/i.test(html) && /^(https?:\/\/\S+)?$/.test(text.trim()) && !e.target.closest?.('input, textarea')) { e.preventDefault(); e.stopImmediatePropagation(); return void import('../secret/given.mjs').then(m => { inside = m; const g = m.given({ files: [], types: [], getData: t => t === 'text/html' ? html : '' }); return g.images.length ? takeInside(g) : say(m.ADDRESS_SAYS, [another]) }) }
    const start = document.getElementById('start-text')
    if (!got.length && !e.defaultPrevented && text.trim() && start && !e.target.closest?.('input, textarea') && !sendBox) { e.preventDefault(); start.value = text }      // send.js reads it when it starts
})
window.sendEarly?.ready(f => { if (f.length !== 1 || !inside?.toExample(f[0].name)) given([...f]) })          // what was dropped or chosen before this was here (../boot.js)
