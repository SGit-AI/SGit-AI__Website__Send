/* uuid.mjs: /tools/uuid/. One UUID when the page opens, or up to 1,000. Version 4 or 7, and the form. Made in the browser; nothing is sent or kept. */
import { $, copy, say, saveAs, leaving, stepper } from './common.mjs'
import { make } from './ids.mjs'

const count = stepper($('count'), draw)
let made = []
const format = () => ({ dashes: $('dashes').checked, capitals: $('capitals').checked, braces: $('braces').checked })
const version = () => Number(document.querySelector('input[name=version]:checked').value)

function draw() { made = make(count(), version(), format()); $('made').textContent = made.join('\n'); $('made').classList.toggle('t-made--many', made.length > 1); say($('says'), '') }
function clear() { made = []; $('made').textContent = ''; say($('says'), '') }

for (const i of document.querySelectorAll('input[name=version], #dashes, #capitals, #braces')) i.addEventListener('change', draw)
$('another').addEventListener('click', draw)
$('copy').addEventListener('click', () => copy(made.join('\n'), $('says'), $('made'), made.length > 1 ? `Copied, ${made.length} of them, one on each line.` : undefined))
$('save').addEventListener('click', () => { saveAs(new TextEncoder().encode(made.join('\n') + '\n'), made.length > 1 ? 'uuids.txt' : 'uuid.txt', 'text/plain'); say($('says'), 'Saved.') })
leaving(clear, draw)
draw()
