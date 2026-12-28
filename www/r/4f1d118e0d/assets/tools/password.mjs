/* tools/password.mjs, with its comments: website/assets/tools/password.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { $, copy, say, leaving, stepper, handOn } from './common.mjs'
import { alphabets, password, passwords, strength } from './chance.mjs'

const boxes = [...document.querySelectorAll('input[name=kind]')], chosen = () => boxes.filter(b => b.checked).map(b => b.value)
const length = stepper($('length'), make)
const picture = handOn($('routes'), $('hand-on'), () => $('made').textContent, 'send-password.png')          // "Send or save it" (#415, #474)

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
