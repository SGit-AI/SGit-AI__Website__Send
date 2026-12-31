/* uuid.mjs: /tools/uuid/. One UUID when the page opens, or up to 1,000. Version 4 or 7, and the form. Made in the browser; nothing is sent or kept. */
import { $, copy, say, saveAs, leaving, stepper } from './common.mjs'
import { v4, v7, shape } from './ids.mjs'

const count = stepper($('count'), more)
let sky = null, ids = [], made = []          // ids: the bytes of the UUIDs on the page; made: their text, in the form chosen
const format = () => ({ dashes: $('dashes').checked, capitals: $('capitals').checked, braces: $('braces').checked })
const version = () => Number(document.querySelector('input[name=version]:checked').value), one = () => version() === 7 ? v7() : v4()

function show() { made = ids.map(b => shape(b, format())); $('made').textContent = made.join('\n'); $('made').classList.toggle('t-made--many', made.length > 1); if (ids.length) sky?.show(ids[0]); say($('says'), '') }
function draw() { ids = Array.from({ length: count() }, one); show() }
function more() { const n = count(); ids = n < ids.length ? ids.slice(0, n) : [...ids, ...Array.from({ length: n - ids.length }, one)]; show() }          // the ones there stay; new ones at the end
function clear() { ids = []; made = []; $('made').textContent = ''; sky?.clear(); sky = null; $('stars').hidden = true; $('to-stars').setAttribute('aria-expanded', 'false'); say($('says'), '') }

for (const i of document.querySelectorAll('input[name=version]')) i.addEventListener('change', draw)
for (const i of document.querySelectorAll('#dashes, #capitals, #braces')) i.addEventListener('change', show)          // a form is only how the same UUIDs are written (#628)
$('another').addEventListener('click', draw)
$('copy').addEventListener('click', () => copy(made.join('\n'), $('says'), $('made'), made.length > 1 ? `Copied, ${made.length} of them, one on each line.` : undefined))
$('save').addEventListener('click', () => { saveAs(new TextEncoder().encode(made.join('\n') + '\n'), made.length > 1 ? 'uuids.txt' : 'uuid.txt', 'text/plain'); say($('says'), 'Saved.') })
// the first UUID as a picture (#531): its code comes at the first press
$('to-stars').addEventListener('click', async () => {
    const b = $('to-stars'), place = $('stars'); if (!place.hidden) { place.hidden = true; b.setAttribute('aria-expanded', 'false'); return }
    try { sky ??= (await import('./stars.mjs')).part(place); sky.show(ids[0]); place.hidden = false; b.setAttribute('aria-expanded', 'true'); sky.focus() } catch { say($('says'), 'This did not load. Load the page again.') }
})
leaving(clear, draw)
draw()
