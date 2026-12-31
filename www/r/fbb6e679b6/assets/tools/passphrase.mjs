/* tools/passphrase.mjs, with its comments: website/assets/tools/passphrase.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { $, copy, say, leaving, stepper, handOn } from './common.mjs'
import { strength } from './chance.mjs'
import { randomWords, WORD_COUNT } from './api.mjs'

let made = [], picture = null
const words = stepper($('count'), make)
picture = handOn($('routes'), $('hand-on'), () => $('made').textContent, 'send-passphrase.png')

const between = () => ({ space: ' ', hyphen: '-', stop: '.', none: '' })[document.querySelector('input[name=between]:checked').value]
function draw() { $('made').textContent = made.join(between()); say($('says'), ''); picture?.changed() }
function make() {
    const s = strength(BigInt(WORD_COUNT) ** BigInt(words()), 'set of words', 'Take more words for that.')
    made = randomWords(words()); draw()
    $('bits').textContent = s.bits; $('why').textContent = s.why; $('use').textContent = s.use; $('strength').dataset.level = s.level
}
function clear() { made = []; $('made').textContent = ''; say($('says'), ''); picture?.clear() }

for (const b of document.querySelectorAll('input[name=between]')) b.addEventListener('change', draw)
$('another').addEventListener('click', make)
$('copy').addEventListener('click', () => copy($('made').textContent, $('says'), $('made')))
leaving(clear, make)
make()
