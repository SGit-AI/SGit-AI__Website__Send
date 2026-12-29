/* app/letters.js, with its comments: website/assets/app/letters.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { $, $$, h, noAnswer, saveAs } from './ui.js'
import { vaultFiles } from './vault-files.js'

const file = vaultFiles($('#letters')), strip = $('#strip'), all = $$('.l-one', strip), says = $('#says'), again = $('#again'); let now = 0, way = null
const wrong = text => { if (!text && document.activeElement === again) strip.focus({ preventScroll: true }); says.textContent = text; again.hidden = !text }
async function show(n) {
    const box = all[n] && $('.l-pic', all[n]); if (!box || box.dataset.on || $('img', box)) return
    box.dataset.on = 'yes'; box.textContent = 'Getting the picture…'
    try { const img = h('img', { src: URL.createObjectURL(await file(box.dataset.file)), alt: box.dataset.alt, width: 1080, height: 1350 }); await img.decode(); box.replaceChildren(img); if (n === now) { const asked = !again.hidden; wrong(''); if (asked) says.textContent = `Picture ${n + 1} is here.` } }
    catch (e) { delete box.dataset.on; box.textContent = ''; if (n === now) wrong(noAnswer(e) ? 'We got no answer, so the picture did not come. Its words are here.' : `The picture did not come: ${e.message}. Its words are here.`) }
}
const near = () => [now, now + 1, now + 2, now - 1].forEach(show)
function here(n) {
    now = n; const t = `${n + 1} of ${all.length}`; if ($('#at').textContent !== t) $('#at').textContent = t
    $('#back').ariaDisabled = String(n === 0); $('#next').ariaDisabled = String(n === all.length - 1)
}
function to(n) { n = Math.max(0, Math.min(all.length - 1, n)); if (n === now) return; wrong(''); here(n); near(); way = n; strip.scrollTo({ left: n * strip.clientWidth }) }

let still; strip.addEventListener('scroll', () => { clearTimeout(still); still = setTimeout(() => { const n = Math.round(strip.scrollLeft / strip.clientWidth); if (way !== null && n !== way) return; way = null; if (n !== now) { wrong(''); here(n); near() } }, 120) })          // to() has asked already for where one is: a second time would take the button "again" away under the finger (#585)
for (const e of ['pointerdown', 'wheel']) strip.addEventListener(e, () => { way = null }, { passive: true })
addEventListener('resize', () => strip.scrollTo({ left: now * strip.clientWidth, behavior: 'instant' }))
strip.addEventListener('keydown', e => { const n = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: all.length - 1 }[e.key]; if (n === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); to(n) })
$('#back').addEventListener('click', () => to(now - 1)); $('#next').addEventListener('click', () => to(now + 1)); here(0); $('#moves').hidden = false
again.addEventListener('click', () => { says.textContent = 'Getting the picture…'; show(now) })

$('#pdf').addEventListener('click', async () => {
    const b = $('#pdf'), line = $('#pdf-says'), names = b.dataset.parts.split(' '), parts = []; if (b.ariaBusy === 'true') return
    b.ariaBusy = 'true'
    try {
        for (const f of names) { line.textContent = `Getting it from the vault, part ${parts.length + 1} of ${names.length}…`; parts.push(await file(f)) }          // each part is checked against our list
        saveAs(new Blob(parts, { type: 'application/pdf' }), b.dataset.as, 'application/pdf'); line.textContent = `Saved as ${b.dataset.as}.`
    } catch (e) { line.textContent = noAnswer(e) ? 'We got no answer, so it did not come. Look if your internet works, and press again.' : `It did not come: ${e.message}. Press again.` }
    b.ariaBusy = 'false'
})
