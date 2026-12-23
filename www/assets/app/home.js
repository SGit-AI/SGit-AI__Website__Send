/* home.js: the home page. It opens nothing and sends nothing. A picture that is dropped, pasted or chosen here is looked
 * at in this browser, see picture.js. Any other file is not read: the person is told where to give it instead, and why.
 * It also draws the six example cards, with the code that draws the real ones, when they come near the screen. */
import { isPicture, look, ask, about } from './picture.js'

const box = document.getElementById('picture'), input = document.getElementById('file'), choose = document.getElementById('choose')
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
document.addEventListener('drop', e => { mark(false); if (withFiles(e)) { e.preventDefault(); if (e.dataTransfer.files.length) take([...e.dataTransfer.files]) } })
document.addEventListener('paste', e => {
    const got = [...(e.clipboardData ? e.clipboardData.files : [])]
    if (got.length) { e.preventDefault(); take(got) }
})

/** The drawings of /secret/, and a strip of invented bytes that holds nothing. When this does not load, the cards stay plain. */
async function drawCards() {
    const [{ paintArtwork }, { drawStrip }] = await Promise.all([import('../secret/artwork.mjs'), import('../secret/strip.mjs')])
    for (const c of document.querySelectorAll('[data-art]')) paintArtwork(c.getContext('2d'), { x: 0, y: 0, width: c.width, height: c.height }, Number(c.dataset.art))
    for (const c of document.querySelectorAll('[data-strip]')) {
        const strip = drawStrip(Uint8Array.from({ length: 24 }, (_, i) => (i * 73 + i * i * 17 + 43 + 31 * c.dataset.strip) & 255), { cell: 8 }), cut = 9 * strip.cell
        c.width = strip.width - 2 * cut; c.height = strip.height       // without the marks at its ends, so that no reader takes it for a real one
        c.getContext('2d').putImageData(new ImageData(strip.data, strip.width, strip.height), -cut, 0)
    }
    document.querySelector('.h-cards').dataset.drawn = 'yes'
}
const near = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) { near.disconnect(); drawCards().catch(() => {}) } }, { rootMargin: '800px' })
if (document.querySelector('.h-cards')) near.observe(document.querySelector('.h-cards'))      // the other designs may have no cards
