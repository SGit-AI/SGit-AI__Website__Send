/* heic-test.mjs: /tools/heic-test/, a page to measure HEIC to JPEG on a real iPhone (Issues__Send #461). Not in the menu, not in the lists, noindex.
 * It tries also what toJpeg skips (above the canvas limit, a half turn, a mirror), only to measure. Nothing leaves the page; the name of the photo and
 * the place in it are never shown, and "Copy the results" copies the words without them. */
import { attempt, use } from '../secret/heic-jpeg.mjs'
import { h } from '../app/ui.js'

const $ = id => document.getElementById(id), urls = []
const mb = n => n < 0.1 * 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024)).toLocaleString('en-GB')} KB` : `${(n / 1024 / 1024).toLocaleString('en-GB', { maximumFractionDigits: 1 })} MB`
const dots = (w, h) => `${w.toLocaleString('en-GB')} by ${h.toLocaleString('en-GB')} dots`
const TURN = ['not turned', 'turned a quarter', 'turned upside down', 'turned three quarters']
let text = ''

$('choose').addEventListener('click', () => $('photo').click())
$('photo').addEventListener('change', () => { const f = $('photo').files[0]; $('photo').value = ''; if (f) run(f) })

async function run(file) {
    for (const u of urls.splice(0)) URL.revokeObjectURL(u)
    $('says').textContent = 'Trying, in this browser…'; $('results').hidden = true; $('copied').textContent = ''
    const r = await attempt(file, { measure: true }), s = r.size, t = r.times
    const lines = s ? [
        ['The photo', `HEIC, ${mb(file.size)}, ${dots(s.width, s.height)} (${s.width * s.height < 1e5 ? 'less than 0.1' : (s.width * s.height / 1e6).toLocaleString('en-GB', { maximumFractionDigits: 1 })} megapixels), ${TURN[s.turn]}${s.mirror ? ', mirrored' : ''}${s.aux.length ? `, with ${s.aux.join(' and ')}` : ''}`],
        ['Drawn by this browser', r.drawn ? `yes, with ${r.decoder}, ${dots(r.drawn.width, r.drawn.height)}: ${r.drawn.width === s.width && r.drawn.height === s.height ? 'the size of the photo' : 'NOT the size of the photo'}` : 'no'],
        ['On the canvas', r.colorSpace ? `${r.colorSpace === 'display-p3' ? 'Display P3' : r.colorSpace}, ${r.empty ? 'EMPTY: nothing was drawn' : 'drawn'}` : 'not reached'],
        ['The JPEG', r.jpeg ? `${mb(r.jpeg.bytes)}, ${r.jpeg.width ? dots(r.jpeg.width, r.jpeg.height) : 'size not read'}, colour profile: ${r.jpeg.profile}` : 'not made'],
        ['Time', ['decoding', 'drawing', 'writing the JPEG'].map((w, i) => { const v = [t.decode, t.draw, t.jpeg][i]; return v === undefined ? null : `${w} ${v.toLocaleString('en-GB')} ms` }).filter(Boolean).join(', ') || 'none'],
        ['Our limits', r.rule || 'none for this photo'],
        ['What Send would do, switched on', r.blob && !r.why ? 'send a JPEG' : `clean it in place, because ${r.why}`],
        ['What Send does today', use.on ? 'the line above' : 'cleans it in place: making a JPEG is switched off until it has been tried'],
        ['Browser', navigator.userAgent],
    ] : [['The photo', `its size could not be read, so it is not a HEIC that we can try (${mb(file.size)})`], ['Browser', navigator.userAgent]]
    $('lines').replaceChildren(...lines.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))
    text = lines.map(([k, v]) => `${k}: ${v}`).join('\n')
    const shown = []
    if (r.blob) { const u = URL.createObjectURL(r.blob); urls.push(u); shown.push(h('figure', {}, h('img', { src: u, alt: 'The JPEG made from the photo. Is it upright, and are its colours right?' }), h('figcaption', {}, 'The JPEG. Is it upright, and are its colours right?'))) }
    const u = URL.createObjectURL(file); urls.push(u); const own = h('img', { src: u, alt: 'The photo, as this browser shows it' })
    own.addEventListener('error', () => own.parentNode?.remove()); shown.push(h('figure', {}, own, h('figcaption', {}, 'The photo, as this browser shows it')))
    $('pictures').replaceChildren(...shown); $('results').hidden = false; $('says').textContent = ''
}

$('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); $('copied').textContent = 'Copied. It holds no name and no place.' } catch { $('copied').textContent = 'This browser did not let the page copy. Select the words above instead.' }
})
