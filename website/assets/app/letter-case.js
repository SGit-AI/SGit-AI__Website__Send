/* letter-case.js: the box of /use-cases/write-to-each-other/ (Issues__Send #576 P1). "Make my card" opens the swap of the home page (swap.js) in place:
 * the name first, then the card to send. Their answer is taken here too, dropped, pasted or chosen, because the page says "drop it here" (#844): two of two
 * people who began here gave it to this page, and nothing happened. Letters are written from there and from the contacts; nothing is sent anywhere. */
import { loadApi } from './api.js'
import { leaveNote } from '../secret/pass-on.mjs'

const box = document.getElementById('letter-case'), start = document.getElementById('letter-start')
loadApi().catch(() => {})          // it comes at once, and a press before it is here waits for it: no press is lost (Issues__Send #534)
start.addEventListener('click', async () => {
    start.disabled = true; start.classList.add('going')
    const send = await loadApi().catch(() => null); if (!send) { start.disabled = false; start.classList.remove('going'); return }          // api.js said why
    /** Their answer, or their card: read in this browser, as /open/ does. false: it is neither, and the panel says so and stays. */
    const sendTo = text => { if (leaveNote(text, 'to')) location.href = `${/^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''}/send/` }          // in the language of this page, as in contacts.js
    const given = async file => {
        const found = await (await import('./picture.js')).look(file); if (found.kind !== 'card' && found.kind !== 'answer') return false
        await (await import('./swap.js'))[found.kind === 'card' ? 'cardGiven' : 'answerGiven']({ send, bytes: found.card, place: box, sendTo }); return true
    }
    document.addEventListener('paste', e => {          // only while the panel asks for it, and never a text
        const choose = box.querySelector('#swap-answer-file'), files = [...e.clipboardData?.files ?? []]; if (!choose || !files.length) return
        e.preventDefault(); const all = new DataTransfer(); for (const x of files) all.items.add(x); choose.files = all.files; choose.dispatchEvent(new Event('change'))
    })
    try { await (await import('./swap.js')).showCard({ send, box, given }) } catch (e) { start.disabled = false; box.append(Object.assign(document.createElement('p'), { className: 'sg-warn', textContent: e.message })) }
    start.classList.remove('going')
})
