/* password.mjs: /tools/password/. One password is there when the page opens. */
import { $, copy, say, leaving, stepper, asPicture } from './common.mjs'
import { alphabets, password, passwords, strength } from './chance.mjs'

const boxes = [...document.querySelectorAll('input[name=kind]')], chosen = () => boxes.filter(b => b.checked).map(b => b.value)
const length = stepper($('length'), make)
const picture = asPicture($('as-picture'), $('hand-on'), () => $('made').textContent, 'send-password.png')          // "As a picture" (#415)

function make() {
    const sets = alphabets(chosen(), $('alike').checked), s = strength(passwords(length(), sets), 'password', 'Make it longer.')
    $('made').textContent = password(length(), sets); say($('says'), '')
    $('bits').textContent = s.bits; $('why').textContent = s.why; $('use').textContent = s.use; $('strength').dataset.level = s.level
    picture?.changed()
}
function clear() { $('made').textContent = ''; say($('says'), ''); picture.clear() }

for (const b of boxes) b.addEventListener('change', () => {
    if (chosen().length) return make()
    b.checked = true; say($('says'), 'One kind has to stay.')
})
$('alike').addEventListener('change', make)
$('another').addEventListener('click', make)
$('copy').addEventListener('click', () => copy($('made').textContent, $('says'), $('made')))
leaving(clear, make)
make()
