/* home.js: the home page. The box at the top is the product itself (send.js, issue 385); this script opens nothing and sends nothing. A picture that is dropped, pasted or chosen here is looked
 * at in this browser, see picture.js. Any other file is not read: the person is told where to give it instead, and why.
 * It also draws the six example cards, with the code that draws the real ones, when they come near the screen. */
import { isPicture, look, ask, about } from './picture.js'
import { sweep } from '../secret/pass-on.mjs'
sweep()      // a note for another page that nobody took, and that is stale now, goes

const byId = (...ids) => ids.map(x => document.getElementById(x)).find(Boolean)        // the home page has the box that sends, so its own are got-*; the designs keep the old ids
const box = byId('got-picture', 'picture'), input = byId('got-file', 'file'), choose = byId('choose')
const sendInput = document.querySelector('#send-form #file')      // the box that sends, at the top of the page (issue 385)
/** The box that sends is loaded at the first touch, or when the browser has nothing else to do, so that the first screen is as light as
 *  before. What was dropped, chosen, pasted or typed before that stays in the box, and send.js takes it when it starts (issue 385). */
let sendBox = null
const load = () => sendInput ? (sendBox ??= import('./send.js').catch(() => { sendBox = null })) : null
for (const ev of ['pointerdown', 'focusin', 'dragenter', 'keydown', 'paste']) addEventListener(ev, load, { capture: true, passive: true, once: true })
const later = () => setTimeout(() => window.requestIdleCallback ? requestIdleCallback(load, { timeout: 3000 }) : load(), 1000)      // about a second after the load, when the browser is idle
if (!navigator.connection?.saveData) { if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true }) }      // whoever saves data gets it at the first touch only
/** The title says which journey this is, and the hero makes room for it. */
document.addEventListener('send-stage', e => {
    const k = e.detail; document.documentElement.dataset.stage = k
    for (const x of document.querySelectorAll('.h-hero__w [data-start]')) x.textContent = x.dataset[k] || x.dataset.start
    if (k === 'secret') preview()
})
/** For a secret, the drawing that it goes in stands where the example cards were, and changes with what is typed. Its marks are made up: the real ones
 *  are the encrypted secret, made when the button is pressed. */
let drawn = null, again = 0
function preview() {
    const hand = document.querySelector('.h-hand'), text = document.getElementById('secret-text'); if (!hand || !text) return
    let c = hand.querySelector('.h-preview'); if (!c) { c = document.createElement('canvas'); c.className = 'h-preview'; c.width = 640; c.height = 540; c.setAttribute('aria-hidden', 'true'); const tag = document.createElement('span'); tag.className = 'h-example'; tag.textContent = 'Example: the picture is made when you press the button'; hand.append(c, tag); text.addEventListener('input', () => { clearTimeout(again); again = setTimeout(paint, 120) }) }      // never mistaken for the real one (issue 406)
    paint()
}
async function paint() {
    const c = document.querySelector('.h-hand .h-preview'), text = document.getElementById('secret-text'); if (!c || !text) return
    drawn ??= import('../secret/drawn/engine.mjs'); const { drawArt } = await drawn
    drawArt(c, { drawing: 0, mood: 0, bytes: Math.max(40, Math.min(1500, new TextEncoder().encode(text.value).length + 60)) })
}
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
    const found = await look(files[0])
    if (mine !== latest) return
    if (found.ours) { const [text, go] = about(found); say(text, [go, another]) }
    else say(`${found.text} Do you want to send it as a file? This page did not keep it, and nothing was sent. Go to the page that sends files, and choose it there.`, [TO_SEND, another])
}
function say(text, actions) {
    ask(box, text, actions)
    box.scrollIntoView({ block: 'nearest' })
}

/** Whoever has an access key in this browser needs no invitation. Only the kind of each entry is read. */
try { if (JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.some(x => x.kind === 'send-access-token')) document.querySelectorAll('.h-no-key').forEach(x => { x.hidden = true }) } catch { /* no keyring */ }

choose.hidden = false
choose.addEventListener('click', () => input.click())
input.addEventListener('change', () => { if (input.files.length) take([...input.files]) })

// anywhere on the page, so that a drop beside the box does not open the file in place of the page
const mark = on => document.documentElement.classList.toggle('h-dropping', on)
const withFiles = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files')
document.addEventListener('dragover', e => { if (withFiles(e)) { e.preventDefault(); mark(true) } })
document.addEventListener('dragleave', e => { if (!e.relatedTarget) mark(false) })
/** A file dropped or pasted anywhere on the page goes into the box that sends, on its first tab. Only the "Choose a picture" below looks at a picture that was sent to you. */
function toBox(files) {
    document.querySelector('#send-form input[name=what][value=file]').click()
    const d = new DataTransfer(); for (const f of files) d.items.add(f)
    sendInput.files = d.files; sendInput.dispatchEvent(new Event('change', { bubbles: true }))
    document.getElementById('start').scrollIntoView({ block: 'nearest' })
}
const given = (files, at) => sendInput && !at?.closest?.('#got') ? toBox(files) : take(files)
document.addEventListener('drop', e => { mark(false); if (e.target.closest?.('#send-form .drop')) return; if (withFiles(e)) { e.preventDefault(); if (e.dataTransfer.files.length) given([...e.dataTransfer.files], e.target) } })
document.addEventListener('paste', e => {
    const got = [...(e.clipboardData ? e.clipboardData.files : [])]
    if (got.length && !e.defaultPrevented) { e.preventDefault(); given(got) }      // the box may have taken it already
    const text = e.clipboardData?.getData('text/plain') || '', start = document.getElementById('start-text')
    if (!got.length && !e.defaultPrevented && text.trim() && start && !e.target.closest?.('input, textarea') && !sendBox) { e.preventDefault(); start.value = text }      // send.js reads it when it starts
})

/** The drawings that a secret can go in, with invented bytes in them. When this does not load, the cards stay plain. */
async function drawCards() {
    const { drawArt } = await import('../secret/drawn/engine.mjs')
    for (const c of document.querySelectorAll('[data-drawing]')) drawArt(c, { drawing: Number(c.dataset.drawing), mood: Number(c.dataset.mood), bytes: 90 })
    document.querySelector('.h-cards').dataset.drawn = 'yes'
}
const near = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) { near.disconnect(); drawCards().catch(() => {}) } }, { rootMargin: '800px' })
if (document.querySelector('.h-cards')) near.observe(document.querySelector('.h-cards'))      // the other designs may have no cards
