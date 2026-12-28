/* passphrase.mjs: /tools/passphrase/. Random words from the list of the Send API, and their strength from the real length of that list. */
import { $, copy, say, leaving, stepper, handOn } from './common.mjs'
import { strength } from './chance.mjs'
import { randomWords, WORD_COUNT } from './api.mjs'

let made = [], picture = null
const words = stepper($('count'), make)
picture = handOn($('routes'), $('hand-on'), () => $('made').textContent, 'send-passphrase.png')          // "Send or save it" (#415, #474)

const between = () => ({ space: ' ', hyphen: '-', stop: '.', none: '' })[document.querySelector('input[name=between]:checked').value]
function draw() { $('made').textContent = made.join(between()); say($('says'), ''); picture?.changed() }
function make() {
    const s = strength(BigInt(WORD_COUNT) ** BigInt(words()), 'set of words', 'Take more words for that.')
    made = randomWords(words()); draw()
    $('bits').textContent = s.bits; $('why').textContent = s.why; $('use').textContent = s.use; $('strength').dataset.level = s.level
}
function clear() { made = []; $('made').textContent = ''; say($('says'), ''); picture?.clear() }

for (const b of document.querySelectorAll('input[name=between]')) b.addEventListener('change', draw)      // the same words, and no word of the list starts with another, so nothing between them loses nothing
$('another').addEventListener('click', make)
$('copy').addEventListener('click', () => copy($('made').textContent, $('says'), $('made')))
leaving(clear, make)
make()
