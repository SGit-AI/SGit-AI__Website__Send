/* media.js: /admin/media/ (Issues__Send #501) and /examples/ (#493). The page stands without it. This gets the large files out of the public vault, once each, plays and saves them, and copies lines. It decides nothing and sends nothing. */
import { $, $$, h, noAnswer, saveAs } from './ui.js'
import { typeOf, vaultFiles } from './vault-files.js'

/** The bytes of a file, from memory the second time: somebody who saw a film downloads it at once. */
const file = vaultFiles($('#media'))

const says = el => el.closest('.m-one').querySelector('.m-says')
/** Runs what a button does, with a line that says so. */
function press(button, work) {
    button.addEventListener('click', async () => {
        const line = says(button); if (button.ariaBusy === 'true') return
        button.ariaBusy = 'true'; line.textContent = 'Getting it from the vault…'
        try { line.textContent = await work() ?? '' } catch (e) { line.textContent = noAnswer(e) ? 'We got no answer, so it did not come. Look if your internet works, and press again.' : e.whole ? e.message : `It did not come: ${e.message}. Press again.` }
        button.ariaBusy = 'false'
    })
}
/** Puts something in the place of the small picture, and gives back the memory of what was there. */
function put(button, ...what) {
    const place = button.closest('.m-one').querySelector('.m-see'); for (const x of place.querySelectorAll('[src^="blob:"]')) { x.pause?.(); URL.revokeObjectURL(x.src) }
    place.replaceChildren(...what); return place
}
for (const b of $$('[data-play]')) press(b, async () => {
    const film = h('video', { controls: true, playsinline: true, loop: b.closest('.m-one').dataset.kind === 'animation', class: b.dataset.play.includes('tall') ? 'm-tall' : false, src: URL.createObjectURL(await file(b.dataset.play)), 'aria-label': b.closest('.m-one').querySelector('h3').textContent })
    put(b, film).scrollIntoView({ block: 'nearest' }); await film.play().catch(() => {}); return film.paused ? 'Ready. Press play.' : ''
})
for (const b of $$('[data-show]')) press(b, async () => {
    const files = b.dataset.show.split(' '), blobs = await Promise.all(files.map(file)), title = b.closest('.m-one').querySelector('h3').textContent
    put(b, h('div', { class: 'm-strip', tabindex: '0', role: 'group', 'aria-label': `${title}, all pictures. Slide sideways` }, blobs.map((x, n) => h('img', { src: URL.createObjectURL(x), alt: `${title}, picture ${n + 1} of ${files.length}` })))).scrollIntoView({ block: 'nearest' })
    return 'Slide sideways to see them all.'
})
for (const b of $$('[data-get]')) press(b, async () => { saveAs(await file(b.dataset.get), b.dataset.as, typeOf(b.dataset.get)); return `Saved as ${b.dataset.as}.` })

/** Copies a text. A browser that does not let us shows it, to copy by hand. */
async function copy(button, text, then) {
    const was = button.textContent
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; setTimeout(() => { button.textContent = was }, 1600); return then('') } catch { then(text) }
}
for (const b of $$('[data-say]')) b.addEventListener('click', () => copy(b, b.dataset.say, text => { says(b).textContent = text ? `Copy this line, and paste it in your session with Claude: ${text}` : 'Copied. Now paste it in your session with Claude.' }))
for (const b of $$('[data-copy]')) b.addEventListener('click', () => copy(b, document.getElementById(b.dataset.copy).textContent, text => { if (text) getSelection().selectAllChildren(document.getElementById(b.dataset.copy)) }))

const kinds = $('#kinds'); if (kinds) kinds.hidden = false          // /examples/ has none
kinds?.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return
    for (const x of $$('button', kinds)) x.ariaPressed = String(x === b)
    for (const one of $$('.m-one')) one.hidden = !!b.dataset.only && one.dataset.kind !== b.dataset.only
    for (const part of $$('.m-part')) {          // and the link to it, with the number of what one sees there (#527)
        const n = $$('.m-one:not([hidden])', part).length, link = $(`.m-jump [href$="${part.id}"]`)
        part.hidden = link.parentNode.hidden = !!b.dataset.only && !n; $('b', link).textContent = n
    }
})
