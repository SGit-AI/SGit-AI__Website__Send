/* home.js: the home page. The box at the top is the product itself (send.js, issue 385); this script opens nothing and sends nothing. A picture that is dropped, pasted or chosen here is looked
 * at in this browser, see picture.js. Any other file is not read: the person is told where to give it instead, and why.
 * It also draws the six example cards, with the code that draws the real ones, when they come near the screen. */
import { isPicture, look, ask, about } from './picture.js'

const byId = (...ids) => ids.map(x => document.getElementById(x)).find(Boolean)        // the home page has the box that sends, so its own are got-*; the designs keep the old ids
const box = byId('got-picture', 'picture'), input = byId('got-file', 'file'), choose = byId('choose')
const sendInput = document.querySelector('#send-form #file')      // the box that sends, at the top of the page (issue 385)
/** The title says what the chosen tab does. */
const titled = () => { const k = document.querySelector('#send-form input[name=what]:checked')?.value === 'secret' ? 'secret' : 'file'; for (const x of document.querySelectorAll('.h-hero__w [data-file]')) x.textContent = x.dataset[k] }
for (const r of document.querySelectorAll('#send-form input[name=what]')) r.addEventListener('change', titled)
titled()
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
})

/** The drawings that a secret can go in, with invented bytes in them. When this does not load, the cards stay plain. */
async function drawCards() {
    const { drawArt } = await import('../secret/drawn/engine.mjs')
    for (const c of document.querySelectorAll('[data-drawing]')) drawArt(c, { drawing: Number(c.dataset.drawing), mood: Number(c.dataset.mood), bytes: 90 })
    document.querySelector('.h-cards').dataset.drawn = 'yes'
}
const near = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) { near.disconnect(); drawCards().catch(() => {}) } }, { rootMargin: '800px' })
if (document.querySelector('.h-cards')) near.observe(document.querySelector('.h-cards'))      // the other designs may have no cards
